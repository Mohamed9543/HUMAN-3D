// Downloads the official BodyParts3D 4.0 release and the Human Reference Atlas male lungs (both CC BY 4.0) into a cache folder.
// The server throttles each connection, so the archive is fetched in ranges and can be resumed.
// Usage: node tools/fetch-bodyparts3d.mjs [cacheDir]
import { mkdir, open, readFile, writeFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { cacheDir } from './paths.mjs';

const BASE = 'https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/';
const TABLES = ['isa_element_parts.txt', 'partof_element_parts.txt', 'partof_inclusion_relation_list.txt', 'isa_inclusion_relation_list.txt'];
const ARCHIVE = 'isa_BP3D_4.0_obj_99.zip';
const LUNGS = 'https://cdn.humanatlas.io/digital-objects/ref-organ/lung-male/v1.4/assets/3d-vh-m-lung.glb';
const CHUNK = 1 << 20;
const CONNECTIONS = 12;

async function get(url, headers = {}, tries = 6) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(180_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (headers.Range && res.status !== 206) throw new Error('server ignored the range request');
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (i >= tries) throw new Error(`${url}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 1000 * i));
    }
  }
}

const dir = cacheDir();
await mkdir(dir, { recursive: true });
await Promise.all(TABLES.map(async (f) => writeFile(join(dir, f), await get(BASE + f))));
await writeFile(join(dir, '3d-vh-m-lung.glb'), await get(LUNGS));

const size = Number((await fetch(BASE + ARCHIVE, { method: 'HEAD' })).headers.get('content-length'));
if (!size) throw new Error('Could not read the archive size');
const path = join(dir, ARCHIVE);
const donePath = `${path}.done.json`;
const done = new Set(await readFile(donePath, 'utf8').then(JSON.parse, () => []));
const file = await open(path, (await stat(path).catch(() => null)) ? 'r+' : 'w+');
const queue = Array.from({ length: Math.ceil(size / CHUNK) }, (_, i) => i).filter((i) => !done.has(i));
const total = done.size + queue.length;

async function worker() {
  for (let i; (i = queue.shift()) !== undefined; ) {
    const start = i * CHUNK;
    const end = Math.min(size, start + CHUNK) - 1;
    const buf = await get(BASE + ARCHIVE, { Range: `bytes=${start}-${end}` });
    if (buf.length !== end - start + 1) throw new Error(`Short read on chunk ${i}`);
    await file.write(buf, 0, buf.length, start);
    done.add(i);
    await writeFile(donePath, JSON.stringify([...done]));
    if (done.size % 10 === 0) console.log(`${done.size}/${total} MB`);
  }
}
await Promise.all(Array.from({ length: CONNECTIONS }, worker));
await file.close();
console.log(`Archive complete: ${path}`);
