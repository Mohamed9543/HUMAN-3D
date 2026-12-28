import { catalog } from '../catalog';

const first = (q, o) => catalog.search(q, o)[0]?.name;

test('search finds structures by anatomical and by common name', () => {
  expect(first('heart')).toBe('Heart');
  expect(first('patella')).toMatch(/patella$/);
  expect(first('kneecap')).toMatch(/patella$/);
  expect(first('  HEART ')).toBe('Heart');
  expect(catalog.search('femur left').map((u) => u.name)).toContain('Left femur');
});

test('search returns nothing for blank or unknown text', () => {
  expect(catalog.search('   ')).toEqual([]);
  expect(catalog.search('zzzz')).toEqual([]);
});

test('search can be limited to one system', () => {
  const hits = catalog.search('artery', { system: 'cardiovascular' });
  expect(hits.length).toBeGreaterThan(10);
  expect(hits.every((u) => u.system === 'cardiovascular' || u.also.includes('cardiovascular'))).toBe(true);
  expect(catalog.search('femur', { system: 'cardiovascular' }).some((u) => u.system === 'skeletal')).toBe(false);
});

test('structures without a 3D model are still found, and marked', () => {
  const [thyroid] = catalog.search('thyroid gland');
  expect(thyroid).toMatchObject({ name: 'Thyroid gland', available: false, parts: [], also: [] });
});

test('a pair resolves to the requested side', () => {
  expect(catalog.resolve('femur').name).toBe('Right femur');
  expect(catalog.resolve('femur', 'Left').name).toBe('Left femur');
  expect(catalog.resolve('kidney', 'Left').side).toBe('Left');
  expect(catalog.resolve('heart', 'Left').name).toBe('Heart');
});

test('every structure appears in the tree of its own system', () => {
  for (const system of new Set(catalog.structures.map((s) => s.system))) {
    const listed = new Set(catalog.tree(system).flatMap((g) => g.items.flatMap((u) => u.parts)));
    const missing = catalog.structures.filter((s, i) => s.system === system && !listed.has(i)).map((s) => s.name);
    expect(missing, system).toEqual([]);
  }
});

test('a system asks for every pack that holds its structures', () => {
  expect(catalog.packsFor('endocrine')).toEqual(expect.arrayContaining(['endocrine', 'digestive']));
  expect(catalog.packsFor('skeletal')).toEqual(['skeletal']);
});
