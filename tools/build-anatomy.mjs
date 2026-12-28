// Converts the BodyParts3D meshes into compressed GLB packs (one per body system) plus the catalogue the app reads.
// Usage: node tools/fetch-bodyparts3d.mjs && node tools/build-anatomy.mjs
import { availableParallelism } from 'node:os';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deserialize, serialize } from 'node:v8';
import { Worker } from 'node:worker_threads';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { cacheDir } from './paths.mjs';
import { ALSO, DETAIL, FLOOR, FLOOR_ORGAN, LAYER_OF_SYSTEM, NAME_TIES, ORGANS, RULES, SKIP } from './taxonomy.mjs';
import { loadLungs } from './hra-lungs.mjs';
import { entries } from './zip.mjs';

const OUT = fileURLToPath(new URL('../client/public/models/', import.meta.url));
const TARGET_TRIANGLES = Number(process.env.TARGET_TRIANGLES || 1_250_000);
const src = cacheDir();
const lap = (label) => console.log(`${(performance.now() / 1000).toFixed(1)}s  ${label}`);
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);

// ---------- concepts ----------
const table = async (f) => (await readFile(join(src, f), 'utf8')).split(/\r?\n/).slice(1).filter(Boolean).map((l) => l.split('\t'));
const conceptName = new Map();
const membership = new Map(); // element -> Map(concept -> element set)
for (const file of ['isa_element_parts.txt', 'partof_element_parts.txt']) {
  const sets = new Map();
  for (const [concept, name, element] of await table(file)) {
    conceptName.set(concept, name);
    if (!sets.has(concept)) sets.set(concept, new Set());
    sets.get(concept).add(element);
  }
  for (const [concept, set] of sets) for (const el of set) {
    if (!membership.has(el)) membership.set(el, new Map());
    const prev = membership.get(el).get(concept);
    if (!prev || prev.size < set.size) membership.get(el).set(concept, set);
  }
}
const parents = new Map();
for (const file of ['isa_inclusion_relation_list.txt', 'partof_inclusion_relation_list.txt']) {
  for (const [p, , c] of await table(file)) (parents.get(c) ?? parents.set(c, new Set()).get(c)).add(p);
}
const ancestors = new Map();
const ancestorsOf = (c) => {
  if (ancestors.has(c)) return ancestors.get(c);
  const out = new Set();
  ancestors.set(c, out);
  for (const p of parents.get(c) ?? []) { out.add(p); for (const a of ancestorsOf(p)) out.add(a); }
  return out;
};
/** The most specific concept for a mesh: fewest meshes, then deepest in the FMA hierarchy. */
function conceptFor(el) {
  const all = [...membership.get(el)];
  const tie = NAME_TIES[el];
  if (tie) return all.find(([c]) => conceptName.get(c) === tie)?.[0] ?? (() => { throw new Error(`No concept "${tie}" for ${el}`); })();
  const smallest = Math.min(...all.map(([, s]) => s.size));
  const candidates = all.filter(([, s]) => s.size === smallest).map(([c]) => c);
  const covered = new Set(candidates.flatMap((c) => [...ancestorsOf(c)]));
  return candidates.filter((c) => !covered.has(c)).sort()[0] ?? candidates.sort()[0];
}

// ---------- geometry ----------
/** BodyParts3D is millimetres, z-up, facing -y. The app uses metres, y-up, facing +z. */
function parseObj(text) {
  const pos = [], idx = [];
  for (let s = 0; s < text.length; ) {
    let e = text.indexOf('\n', s);
    if (e < 0) e = text.length;
    if (text[s] === 'v' && text[s + 1] === ' ') {
      const [, x, y, z] = text.slice(s, e).split(/\s+/);
      pos.push(+x / 1000, +z / 1000, -y / 1000);
    } else if (text[s] === 'f') {
      const v = text.slice(s + 2, e).trim().split(/\s+/).map((t) => parseInt(t, 10) - 1);
      for (let i = 2; i < v.length; i++) idx.push(v[0], v[i - 1], v[i]);
    }
    s = e + 1;
  }
  return weld(pos, idx);
}
function weld(pos, idx) {
  const map = new Map(), out = [], remap = new Uint32Array(pos.length / 3);
  for (let i = 0; i < remap.length; i++) {
    const k = `${Math.round(pos[i * 3] * 1e6)},${Math.round(pos[i * 3 + 1] * 1e6)},${Math.round(pos[i * 3 + 2] * 1e6)}`;
    let j = map.get(k);
    if (j === undefined) { map.set(k, (j = out.length / 3)); out.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); }
    remap[i] = j;
  }
  const tri = [];
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [remap[idx[i]], remap[idx[i + 1]], remap[idx[i + 2]]];
    if (a !== b && b !== c && a !== c) tri.push(a, b, c);
  }
  return { positions: new Float32Array(out), indices: new Uint32Array(tri) };
}
function concat(parts) {
  const positions = new Float32Array(parts.reduce((s, p) => s + p.positions.length, 0));
  const indices = new Uint32Array(parts.reduce((s, p) => s + p.indices.length, 0));
  let v = 0, i = 0;
  for (const p of parts) {
    positions.set(p.positions, v * 3);
    for (const x of p.indices) indices[i++] = x + v;
    v += p.positions.length / 3;
  }
  return { positions, indices };
}
function simplify({ positions, indices }, target) {
  let idx = indices;
  if (indices.length / 3 > target) {
    [idx] = MeshoptSimplifier.simplify(indices, positions, 3, Math.floor(target) * 3, 0.02, []);
  }
  const [remap, unique] = MeshoptSimplifier.compactMesh(idx);
  const out = new Float32Array(unique * 3);
  for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) out.set(positions.subarray(i * 3, i * 3 + 3), remap[i] * 3);
  return { positions: out, indices: idx };
}
function vertexNormals({ positions: p, indices }) {
  const n = new Float32Array(p.length);
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] += nx; n[k + 1] += ny; n[k + 2] += nz; }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return n;
}
function bounds(p) {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], p[i + k]); b[k + 3] = Math.max(b[k + 3], p[i + k]); }
  return b;
}

/** Longest axis of a muscle and its half length: the viewer runs the fibre shading along it. */
function mainAxis(p, center) {
  const c = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < p.length; i += 3) {
    const [x, y, z] = [p[i] - center[0], p[i + 1] - center[1], p[i + 2] - center[2]];
    c[0] += x * x; c[1] += x * y; c[2] += x * z; c[3] += y * y; c[4] += y * z; c[5] += z * z;
  }
  let v = [0.3, 1, 0.2];
  for (let k = 0; k < 40; k++) {
    v = [c[0] * v[0] + c[1] * v[1] + c[2] * v[2], c[1] * v[0] + c[3] * v[1] + c[4] * v[2], c[2] * v[0] + c[4] * v[1] + c[5] * v[2]];
    const l = Math.hypot(...v) || 1;
    v = v.map((a) => a / l);
  }
  let half = 0;
  for (let i = 0; i < p.length; i += 3) half = Math.max(half, Math.abs((p[i] - center[0]) * v[0] + (p[i + 1] - center[1]) * v[1] + (p[i + 2] - center[2]) * v[2]));
  return [...v, half].map((a) => +a.toFixed(4));
}

// ---------- read ----------
// Parsing 6.7 million faces takes a while, so the result is kept beside the archive. A change to NAME_TIES makes a new cache file.
async function readMeshes() {
  const byConcept = new Map();
  for (const [name, read] of entries(await readFile(join(src, 'isa_BP3D_4.0_obj_99.zip')))) {
    const el = name.match(/([^/]+)\.obj$/i)?.[1];
    if (!el) continue;
    if (!membership.has(el)) { console.warn(`Skipping ${el}: not in the concept tables`); continue; }
    const concept = conceptFor(el);
    if (!byConcept.has(concept)) byConcept.set(concept, { concept, elements: [], meshes: [] });
    const s = byConcept.get(concept);
    s.elements.push(el);
    s.meshes.push(parseObj(read().toString('latin1')));
  }
  return [...byConcept.values()].map(({ meshes, ...s }) => ({ ...s, mesh: concat(meshes) }));
}
const parsed = join(src, `parsed-${createHash('sha1').update(JSON.stringify(NAME_TIES)).digest('hex').slice(0, 8)}.v8`);
const raw = await readFile(parsed).then(deserialize, async () => {
  const fresh = await readMeshes();
  await writeFile(parsed, serialize(fresh));
  return fresh;
});
lap(`${raw.length} structures read`);

const structures = [];
for (const s of raw) {
  const name = conceptName.get(s.concept).replace(/oesophag/g, 'esophag').replace(/(segment )([ivx]+)$/, (_, a, b) => a + b.toUpperCase());
  if (SKIP.test(name)) continue;
  structures.push({
    id: s.concept, name, elements: s.elements, source: 'bp3d', mesh: s.mesh,
    concepts: new Set(s.elements.flatMap((e) => [...membership.get(e).keys()])),
  });
}
structures.push(...(await loadLungs(src, weld)));
const floor = Math.min(...structures.map((s) => bounds(s.mesh.positions)[1]));
const spine = structures.filter((s) => /vertebra$|^sacrum$/.test(s.name)).map((s) => bounds(s.mesh.positions));
const midX = spine.reduce((a, b) => a + (b[0] + b[3]) / 2, 0) / spine.length;
const all = bounds(concat(structures.map((s) => s.mesh)).positions);
const midZ = (all[2] + all[5]) / 2;
for (const { mesh } of structures) for (let i = 0; i < mesh.positions.length; i += 3) {
  mesh.positions[i] -= midX; mesh.positions[i + 1] -= floor; mesh.positions[i + 2] -= midZ;
}

// ---------- classify ----------
const unclassified = [];
for (const s of structures) {
  s.bbox = bounds(s.mesh.positions);
  s.center = [0, 1, 2].map((k) => (s.bbox[k] + s.bbox[k + 3]) / 2);
  if (!s.system) {
    const rule = RULES.find(([, , test]) => test(s));
    if (!rule) { unclassified.push(s.name); continue; }
    s.system = rule[0];
    s.group = typeof rule[1] === 'function' ? rule[1](s) : rule[1];
  }
  s.also = ALSO.find(([re]) => re.test(s.name))?.[1].filter((x) => x !== s.system) ?? [];
}
if (unclassified.length) throw new Error(`Unclassified structures: ${unclassified.join('; ')}`);

const organs = ORGANS.map(({ test, ...o }) => {
  const parts = structures.filter(test).map((s) => s.id);
  if (!parts.length) throw new Error(`Organ ${o.id} has no parts`);
  if (conceptName.has(o.fma) && conceptName.get(o.fma).toLowerCase() !== o.name.toLowerCase()) throw new Error(`${o.fma} is "${conceptName.get(o.fma)}", not "${o.name}"`);
  if (o.fma && !conceptName.has(o.fma)) console.warn(`${o.name}: ${o.fma} is not in the source tables, id omitted`);
  return { ...o, fma: conceptName.has(o.fma) ? o.fma : null, parts };
});
if (process.argv.includes('--list')) {
  for (const g of new Set(structures.map((s) => `${s.system} / ${s.group}`))) console.log(`\n## ${g}: ${structures.filter((s) => `${s.system} / ${s.group}` === g).map((s) => s.name).join('; ')}`);
  process.exit();
}

// ---------- simplify ----------
// Triangle budget follows the square root of source density, so small detailed parts keep their shape.
const weight = (s) => Math.sqrt(s.mesh.indices.length / 3) * (DETAIL.find(([re]) => re.test(s.name))?.[1] ?? 1);
const totalSource = structures.reduce((a, s) => a + s.mesh.indices.length / 3, 0);
const weights = new Map(structures.map((s) => [s, weight(s)]));
const totalWeight = structures.reduce((a, s) => a + weights.get(s), 0);
for (const s of structures) {
  s.mesh = simplify(s.mesh, Math.max(FLOOR[s.system] ?? FLOOR_ORGAN, (TARGET_TRIANGLES * weights.get(s)) / totalWeight));
  s.mesh.normals = vertexNormals(s.mesh);
}
const triangles = structures.reduce((a, s) => a + s.mesh.indices.length / 3, 0);
lap(`simplified ${Math.round(totalSource)} -> ${triangles} triangles`);

// ---------- packs ----------
const packs = Object.keys(LAYER_OF_SYSTEM).map((system) => ({ system, items: structures.filter((s) => s.system === system) })).filter((p) => p.items.length);
await mkdir(OUT, { recursive: true });
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

// Vertices are split across worker threads; two cores stay free for the rest of the machine.
const threads = Math.max(1, Math.min(8, availableParallelism() - 2));
async function bakeOcclusion({ positions, indices }, normals, reach) {
  const key = createHash('sha1').update(positions).update(indices).update(String(reach)).digest('hex');
  const cached = join(src, `ao-${key}.bin`);
  const hit = await readFile(cached).catch(() => null);
  if (hit) return new Uint8Array(hit);
  const count = positions.length / 3;
  const parts = Math.min(threads, Math.ceil(count / 4000));
  const chunks = await Promise.all(Array.from({ length: parts }, (_, i) => new Promise((resolve, reject) => {
    const [from, to] = [Math.floor((count * i) / parts), Math.floor((count * (i + 1)) / parts)];
    new Worker(new URL('./ao-worker.mjs', import.meta.url), { workerData: { positions, normals, indices, rays: 32, reach, from, to } })
      .once('message', resolve).once('error', reject);
  })));
  const ao = new Uint8Array(count);
  chunks.reduce((o, c) => (ao.set(c, o), o + c.length), 0);
  await writeFile(cached, ao);
  return ao;
}

async function buildPack({ system, items }) {
  const merged = concat(items.map((s) => s.mesh));
  const normals = new Float32Array(merged.positions.length);
  let o = 0;
  for (const s of items) { normals.set(s.mesh.normals, o); o += s.mesh.normals.length; }
  const ao = await bakeOcclusion(merged, normals, system === 'integumentary' ? 0.12 : 0.05);
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
  const buffer = doc.createBuffer();
  doc.getRoot().getAsset().copyright = 'BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0' + (items.some((s) => s.source === 'hra') ? '; Human Reference Atlas, CC BY 4.0' : '');
  const scene = doc.createScene(system);
  let v = 0;
  for (const s of items) {
    const count = s.mesh.positions.length / 3;
    const attr = (type, array, norm = false) => doc.createAccessor().setType(type).setArray(array).setNormalized(norm).setBuffer(buffer);
    const prim = doc.createPrimitive()
      .setIndices(attr('SCALAR', s.mesh.indices))
      .setAttribute('POSITION', attr('VEC3', s.mesh.positions))
      .setAttribute('NORMAL', attr('VEC3', s.mesh.normals))
      .setAttribute('_AO', attr('SCALAR', ao.slice(v, v + count), true));
    v += count;
    scene.addChild(doc.createNode(s.id).setMesh(doc.createMesh(s.id).addPrimitive(prim)));
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizationVolume: 'scene', quantizePosition: 16, quantizeNormal: 8, quantizeGeneric: 8 }));
  const glb = await io.writeBinary(doc);
  await writeFile(join(OUT, `${system}.glb`), glb);
  lap(`${system}: ${items.length} structures, ${(glb.length / 1e6).toFixed(2)} MB`);
  return { system, bytes: glb.length, structures: items.length, triangles: items.reduce((a, s) => a + s.mesh.indices.length / 3, 0) };
}
await rm(join(OUT, 'catalog.json'), { force: true });
const packInfo = [];
for (const pack of packs) packInfo.push(await buildPack(pack));

// ---------- catalogue ----------
const round = (x) => +x.toFixed(4);
await writeFile(join(OUT, 'catalog.json'), JSON.stringify({
  version: 1,
  bounds: bounds(concat(structures.map((s) => s.mesh)).positions).map(round),
  packs: Object.fromEntries(packInfo.sort((a, b) => a.system.localeCompare(b.system)).map(({ system, ...p }) => [system, { file: `${system}.glb`, ...p }])),
  organs,
  structures: structures.map((s) => ({
    id: s.id, name: s.name[0].toUpperCase() + s.name.slice(1), system: s.system, group: s.group, layer: LAYER_OF_SYSTEM[s.system],
    ...(s.also.length && { also: s.also }), ...(s.source !== 'bp3d' && { source: s.source }), bbox: s.bbox.map(round),
    ...(s.system === 'muscular' && { axis: mainAxis(s.mesh.positions, s.center) }),
  })),
}));
lap(`done: ${structures.length} structures, ${(packInfo.reduce((a, p) => a + p.bytes, 0) / 1e6).toFixed(1)} MB`);
