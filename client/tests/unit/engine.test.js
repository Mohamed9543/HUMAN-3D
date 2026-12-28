import { Box3, Ray, Vector3 } from 'three';
import { FOV, frameBox, framePreset, PRESETS } from '@/engine/framing';
import { layoutCallouts } from '@/engine/labelLayout';
import { pickStructure } from '@/engine/picking';
import { cameraAt, STEPS } from '@/features/landing/steps';
import { catalog } from '../catalog';

const { bounds } = catalog;
const tan = Math.tan((FOV * Math.PI) / 360);

test.each([['front', 2, 1], ['back', 2, -1], ['left', 0, 1], ['right', 0, -1], ['top', 1, 1], ['bottom', 1, -1]])('%s view looks from the right side', (id, axis, sign) => {
  const { eye, target } = framePreset(id, bounds, 1.6);
  expect(Math.sign(eye[axis] - target[axis])).toBe(sign);
});

test.each([0.5, 1, 1.8])('the front view fits the whole body at aspect ratio %s', (aspect) => {
  const { distance } = framePreset('front', bounds, aspect);
  expect(distance * tan * 2).toBeGreaterThan(bounds[4] - bounds[1]);
  expect(distance * tan * 2 * aspect).toBeGreaterThan(bounds[3] - bounds[0]);
});

test('every unit with a model can be framed', () => {
  for (const u of catalog.units.filter((x) => x.available)) {
    const { eye, distance } = frameBox(u.bbox, bounds, 1.3);
    expect([...eye, distance].every(Number.isFinite), u.name).toBe(true);
    expect(distance, u.name).toBeGreaterThan(0.1);
  }
  expect(Object.keys(PRESETS)).toHaveLength(6);
});

const quad = (index, z) => ({
  position: new Float32Array([-1, -1, z, 1, -1, z, 0, 1, z]), elements: new Uint32Array([0, 1, 2]),
  ranges: [{ index, start: 0, end: 3, box: new Box3(new Vector3(-1, -1, z), new Vector3(1, 1, z)) }],
});

test('picking returns the nearest solid structure and passes through the others', () => {
  const ray = new Ray(new Vector3(0, 0, 5), new Vector3(0, 0, -1));
  const packs = [quad(1, 0), quad(2, 1)];
  expect(pickStructure(ray, packs, () => true).index).toBe(2);
  expect(pickStructure(ray, packs, (i) => i !== 2).index).toBe(1);
  expect(pickStructure(ray, packs, () => false)).toBeNull();
  expect(pickStructure(new Ray(new Vector3(5, 0, 5), new Vector3(0, 0, -1)), packs, () => true)).toBeNull();
});

test('labels never overlap and stay inside the view', () => {
  const anchors = Array.from({ length: 60 }, (_, i) => ({ id: i, x: (i * 37) % 800, y: 300 + (i % 5), size: i }));
  const placed = layoutCallouts(anchors, { width: 800, height: 600 });
  for (const side of ['left', 'right']) {
    const ys = placed.filter((p) => p.side === side).map((p) => p.labelY);
    ys.slice(1).forEach((y, i) => expect(y - ys[i]).toBeGreaterThanOrEqual(29.9));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(600);
  }
});

test('the landing camera rests on each stop and stays in range', () => {
  STEPS.forEach((s, i) => { for (const k of Object.keys(s.camera)) expect(cameraAt(i)[k]).toBeCloseTo(s.camera[k]); });
  expect(cameraAt(-3)).toEqual(cameraAt(0));
  expect(cameraAt(99)).toEqual(cameraAt(STEPS.length - 1));
});
