import { readdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { brotliCompress, constants } from 'node:zlib';

// Runs after the build. The strongest compression is too slow for every visit, so it is done once and the server sends the result.
const DIST = fileURLToPath(new URL('./dist', import.meta.url));
const TYPES = ['.js', '.css', '.json', '.glb', '.svg'];
const brotli = promisify(brotliCompress);

const files = readdirSync(DIST, { recursive: true }).filter((f) => TYPES.includes(extname(f)));
const sizes = await Promise.all(files.map(async (f) => {
  const data = await readFile(join(DIST, f));
  const packed = await brotli(data, { params: { [constants.BROTLI_PARAM_SIZE_HINT]: data.length } });
  if (packed.length < data.length * 0.95) await writeFile(join(DIST, `${f}.br`), packed);
  return [data.length, Math.min(packed.length, data.length)];
}));
const mb = (i) => (sizes.reduce((n, s) => n + s[i], 0) / 1e6).toFixed(1);
console.log(`Compressed ${files.length} files from ${mb(0)} MB to ${mb(1)} MB.`);
