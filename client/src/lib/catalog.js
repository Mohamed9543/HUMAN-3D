import { CONTENT } from '../data/content.js';
import { REFERENCES } from '../data/references.js';
import { LAYERS, SYSTEMS } from '../data/systems.js';

const baseName = (name) => name.toLowerCase().replace(/\b(left|right) /g, '');
const sideOf = (name) => (/\bright\b/i.test(name) ? 'Right' : /\bleft\b/i.test(name) ? 'Left' : null);
export const normalise = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Names a unit can be found by. The first one leaves out the side, so "femur" finds both. */
export const searchNames = (unit) => [baseName(unit.name), unit.name, unit.content?.common, unit.content?.name].filter(Boolean).map(normalise);

/** How well a normalised query fits, or 0. Exact names first, then prefixes, then matches inside a name. Every word must match. */
export function matchScore(q, { names, name, isOrgan, isWritten }) {
  const words = q.split(' ');
  let score = 0;
  if (names.includes(q)) score = 100;
  else if (names.some((n) => n.startsWith(q))) score = 70;
  else if (names.some((n) => words.every((w) => ` ${n}`.includes(` ${w}`)))) score = 50;
  else if (names.some((n) => words.every((w) => n.includes(w)))) score = 25;
  return score && score + (isOrgan ? 12 : 0) + (isWritten ? 8 : 0) - name.length / 20;
}

const union = (boxes) => boxes.reduce((a, b) => [0, 1, 2, 3, 4, 5].map((k) => (k < 3 ? Math.min(a[k], b[k]) : Math.max(a[k], b[k]))));

/**
 * Joins the generated 3D catalog with the written content.
 * A "unit" is anything a person can select: a single structure, an organ made of several structures,
 * or a written entry that has no 3D model (`available: false`).
 */
export function createCatalog(raw) {
  const { structures } = raw;
  const units = new Map();
  const indexOf = new Map(structures.map((s, i) => [s.id, i]));

  const contentKey = (id, name) => [id, id.replace(/^(left|right)-/, ''), baseName(name)].find((k) => CONTENT[k]) ?? null;
  const add = (unit) => {
    const key = contentKey(unit.id, unit.name);
    units.set(unit.id, { also: [], ...unit, side: sideOf(unit.name), contentKey: key, content: key ? CONTENT[key] : null });
  };

  for (const o of raw.organs) {
    const parts = o.parts.map((id) => indexOf.get(id));
    add({
      id: o.id, name: o.name, fma: o.fma ?? null, system: o.system, kind: 'organ', pickable: o.pick !== false, available: true, parts,
      // An organ belongs to another system only when most of it does: the hypothalamus does not make the whole brain endocrine.
      also: SYSTEMS.map((s) => s.id).filter((id) => parts.filter((i) => structures[i].also?.includes(id)).length > parts.length / 2),
      group: structures[parts[0]].group, bbox: union(parts.map((i) => structures[i].bbox)), source: structures[parts[0]].source ?? 'bp3d',
    });
  }
  structures.forEach((s, i) => add({
    id: s.id, name: s.name, fma: s.id, system: s.system, also: s.also ?? [], kind: 'structure', pickable: true, available: true,
    parts: [i], group: s.group, bbox: s.bbox, source: s.source ?? 'bp3d',
  }));
  for (const [key, c] of Object.entries(CONTENT)) {
    if (c.unavailable) add({ id: key, name: c.common, fma: null, system: c.system, also: c.also ?? [], kind: 'entry', available: false, parts: [], group: 'Not in the 3D model', bbox: null });
  }

  const all = [...units.values()];
  const organOf = new Array(structures.length).fill(null);
  for (const u of all) if (u.kind === 'organ' && u.pickable) for (const i of u.parts) organOf[i] = u;

  const byBase = new Map();
  const bySide = new Map(all.filter((u) => u.side).map((u) => [`${u.side} ${baseName(u.name)}`, u]));
  for (const u of all) {
    for (const k of new Set([u.contentKey, baseName(u.name)])) {
      if (k && !(byBase.get(k)?.side === 'Right') && (!byBase.has(k) || u.side === 'Right')) byBase.set(k, u);
    }
  }
  /** Finds a unit from an id or from the plain names used in the content files. Paired structures resolve to `side`. */
  const resolve = (key, side = 'Right') => {
    const unit = units.get(key) ?? units.get(`right-${key}`) ?? byBase.get(key) ?? null;
    return (unit?.side && unit.id !== key && bySide.get(`${side} ${baseName(unit.name)}`)) || unit;
  };

  const index = all.map((unit) => ({ unit, name: unit.name, names: searchNames(unit), isOrgan: unit.kind === 'organ', isWritten: !!unit.content }));

  function search(query, { system = null, limit = 40 } = {}) {
    const q = normalise(query);
    if (!q) return [];
    return index
      .filter(({ unit }) => !system || unit.system === system || unit.also.includes(system))
      .map((entry) => ({ unit: entry.unit, score: matchScore(q, entry) }))
      .filter((h) => h.score)
      .sort((a, b) => b.score - a.score || a.unit.name.localeCompare(b.unit.name))
      .slice(0, limit).map((h) => h.unit);
  }

  const inSystem = (s, id) => s.system === id || (s.also ?? []).includes(id);
  /** Tree for the sidebar: system, then group, then units. Parts of an organ sit under the organ. */
  function tree(systemId) {
    const groups = new Map();
    const place = (u) => (groups.get(u.group) ?? groups.set(u.group, []).get(u.group)).push(u);
    for (const u of all) {
      if (!inSystem(u, systemId)) continue;
      if (u.kind === 'structure' && organOf[u.parts[0]] && inSystem(organOf[u.parts[0]], systemId)) continue;
      place(u);
    }
    // Groups that hold a principal structure of the system come first.
    const key = SYSTEMS.find((s) => s.id === systemId).key.map((k) => resolve(k)?.group);
    const rank = (g) => (key.includes(g) ? key.indexOf(g) : key.length);
    return [...groups].sort((a, b) => rank(a[0]) - rank(b[0])).map(([name, items]) => ({ name, items: items.sort((a, b) => (b.kind === 'organ') - (a.kind === 'organ') || baseName(a.name).localeCompare(baseName(b.name)) || a.name.localeCompare(b.name)) }));
  }

  return {
    structures, packs: raw.packs, bounds: raw.bounds, units: all,
    get: (id) => units.get(id) ?? null,
    resolve, search, tree,
    unitAt: (i) => units.get(structures[i].id),
    organAt: (i) => organOf[i],
    countIn: (systemId) => structures.reduce((n, s) => n + inSystem(s, systemId), 0),
    /** Asset packs that hold at least one structure of the system, for example endocrine needs the digestive pack for the pancreas. */
    packsFor: (systemId) => [...new Set(structures.filter((s) => inSystem(s, systemId)).map((s) => s.system))],
    /** Structures its entry links to, on the same side of the body. */
    related: (unit) => (unit.content?.related ?? []).map((k) => resolve(k, unit.side ?? undefined)).filter((u) => u && u.id !== unit.id),
    references: (unit) => (unit.content?.refs ?? SYSTEMS.find((s) => s.id === unit.system)?.refs ?? []).map((r) => REFERENCES[r]),
    /** Inside another structure of the same system, such as a heart valve or the hippocampus. Vessels surround, but do not enclose. */
    isBuried: (unit) => structures.some((s, i) => s.system === unit.system && (s.system !== 'cardiovascular' || s.group === 'Heart') && !unit.parts.includes(i)
      && [0, 1, 2].every((k) => s.bbox[k] <= unit.bbox[k] && s.bbox[k + 3] >= unit.bbox[k + 3])),
    neighbours: (unit) => all.filter((u) => u.group === unit.group && u.system === unit.system && u.id !== unit.id && u.available && !u.parts.some((p) => unit.parts.includes(p))).slice(0, 6),
  };
}

export const layerOf = (systemId) => LAYERS.findIndex((l) => l.systems.includes(systemId));

let pending;
export function loadCatalog() {
  pending ??= fetch(`${import.meta.env.BASE_URL}models/catalog.json`).then((r) => {
    if (!r.ok) throw new Error(`The anatomy catalog could not be loaded (HTTP ${r.status}).`);
    return r.json();
  }).then(createCatalog).catch((e) => { pending = undefined; throw e; });
  return pending;
}

/** Address that opens a structure in the workspace. */
export const exploreLink = (id) => `/explore?structure=${encodeURIComponent(id)}`;
