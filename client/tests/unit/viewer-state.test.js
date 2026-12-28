import { SYSTEMS } from '@/data/systems';
import { computeAppearance, GHOST, HIDDEN, requiredPacks, SOLID, XRAY } from '@/lib/appearance';
import { activeLayer, useAtlas } from '@/store/useAtlas';
import { catalog, indexOf } from '../catalog';

const s = () => useAtlas.getState();
const level = (name) => computeAppearance(catalog, s())[indexOf(name)];
const heartPart = () => catalog.get('heart').parts[0];
beforeEach(() => s().reset());

test('starts with the muscles and the skeleton', () => {
  expect(level('Right femur')).toBe(SOLID);
  expect(level('Skin')).toBe(HIDDEN);
  s().peelTo('muscles');
  expect(activeLayer(s().systems)).toBe('muscles');
});

test('peeling to a layer removes everything above it', () => {
  s().peelTo('skeleton');
  expect(activeLayer(s().systems)).toBe('skeleton');
  expect(level('Right femur')).toBe(SOLID);
  const muscle = catalog.structures.findIndex((x) => x.system === 'muscular' && !x.also);
  expect(computeAppearance(catalog, s())[muscle]).toBe(HIDDEN);
  s().peelTo('vessels');
  expect(level('Right femur')).toBe(HIDDEN);
});

test('focusing a system keeps the body as a translucent outline', () => {
  s().focusSystem('cardiovascular');
  expect(s().activeSystem).toBe('cardiovascular');
  expect(level('Right femur')).toBeCloseTo(GHOST);
  expect(computeAppearance(catalog, s())[heartPart()]).toBe(SOLID);
  expect(requiredPacks(catalog, s().systems)).toEqual(expect.arrayContaining(['cardiovascular', 'skeletal', 'integumentary']));
  expect(requiredPacks(catalog, s().systems)).not.toContain('muscular');
});

test('system visibility is independent for every system', () => {
  for (const { id } of SYSTEMS) { s().setSystem(id, 'hidden'); expect(s().systems[id]).toBe('hidden'); }
  expect(requiredPacks(catalog, s().systems)).toEqual([]);
});

test('the first click selects the organ and the second one the part', () => {
  s().pick(catalog, heartPart());
  expect(s().selected).toBe('heart');
  s().pick(catalog, heartPart());
  expect(s().selected).toBe(catalog.structures[heartPart()].id);
  s().pick(catalog, null);
  expect(s().selected).toBeNull();
});

test('isolating shows one organ, and isolating again brings the rest back', () => {
  s().locate(catalog, 'heart');
  s().isolate('heart');
  const out = computeAppearance(catalog, s());
  expect([...out].filter((v) => v === SOLID)).toHaveLength(catalog.get('heart').parts.length);
  expect(level('Right femur')).toBe(HIDDEN);
  s().isolate('heart');
  expect(s().isolated).toBeNull();
});

test('hiding removes a structure until it is shown or located again', () => {
  const femur = catalog.resolve('femur').id;
  s().select(femur);
  s().hide(catalog, femur);
  expect(level('Right femur')).toBe(HIDDEN);
  expect(s().selected).toBeNull();
  s().locate(catalog, femur);
  expect(level('Right femur')).toBe(SOLID);
});

test('x-ray fades everything but the selection', () => {
  s().select(catalog.resolve('femur').id);
  s().toggleXray();
  expect(level('Right femur')).toBe(SOLID);
  expect(level('Left femur')).toBeCloseTo(XRAY);
});

test('locating a covered structure uncovers it and moves the camera', () => {
  const { n } = s().view;
  s().locate(catalog, 'heart');
  expect(s().systems.muscular).toBe('hidden');
  expect(s().view).toMatchObject({ type: 'focus', id: 'heart', n: n + 1 });
});

test('selecting an entry without a model leaves the scene as it was', () => {
  const { systems, view } = s();
  s().locate(catalog, 'thyroid');
  expect(s()).toMatchObject({ selected: 'thyroid', systems, view });
});
