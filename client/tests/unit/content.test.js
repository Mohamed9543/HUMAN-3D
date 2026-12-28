import { existsSync } from 'node:fs';
import { CONTENT } from '@/data/content';
import { REFERENCES } from '@/data/references';
import { SYSTEMS } from '@/data/systems';
import { catalog } from '../catalog';

test('there are twelve systems, each with text, references and principal structures that resolve', () => {
  expect(SYSTEMS).toHaveLength(12);
  for (const s of SYSTEMS) {
    expect(s.overview.length, s.id).toBeGreaterThan(80);
    expect(s.relations, s.id).toBeTruthy();
    expect(s.key.filter((k) => !catalog.resolve(k)), s.id).toEqual([]);
    expect(s.refs.filter((r) => !REFERENCES[r]), s.id).toEqual([]);
    expect(s.refs.length, s.id).toBeGreaterThan(0);
  }
});

describe.each(Object.entries(CONTENT))('entry %s', (key, c) => {
  test('is complete, cited, linked and shown somewhere', () => {
    for (const field of ['name', 'common', 'description', 'location']) expect(c[field], field).toBeTruthy();
    expect(c.functions.length).toBeGreaterThan(0);
    expect(c.refs.length).toBeGreaterThan(0);
    expect(c.refs.filter((r) => !REFERENCES[r])).toEqual([]);
    expect((c.related ?? []).filter((k) => !catalog.resolve(k))).toEqual([]);
    expect(catalog.units.some((u) => u.contentKey === key)).toBe(true);
  });
});

test('every pack named in the catalog exists on disk', () => {
  for (const p of Object.values(catalog.packs)) expect(existsSync(`public/models/${p.file}`), p.file).toBe(true);
});
