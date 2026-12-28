import { crc32, inflateRawSync } from 'node:zlib';

/** Minimal reader for the (non-zip64) BodyParts3D archive. Yields [name, read()] and verifies each CRC. */
export function* entries(buf) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('Not a zip archive, or the download is incomplete');
  let p = buf.readUInt32LE(eocd + 16);
  for (let i = buf.readUInt16LE(eocd + 10); i > 0; i--) {
    const [method, crc, csize] = [buf.readUInt16LE(p + 10), buf.readUInt32LE(p + 16), buf.readUInt32LE(p + 20)];
    const [nl, xl, cl, off] = [buf.readUInt16LE(p + 28), buf.readUInt16LE(p + 30), buf.readUInt16LE(p + 32), buf.readUInt32LE(p + 42)];
    const name = buf.toString('utf8', p + 46, p + 46 + nl);
    p += 46 + nl + xl + cl;
    yield [name, () => {
      const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
      const raw = buf.subarray(start, start + csize);
      const out = method === 8 ? inflateRawSync(raw) : Buffer.from(raw);
      if (crc32(out) !== crc) throw new Error(`CRC mismatch in ${name}`);
      return out;
    }];
  }
}
