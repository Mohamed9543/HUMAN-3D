import { Box3, BoxGeometry, BufferAttribute, Ray, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { frameSection } from '@/engine/framing';
import { pickStructure } from '@/engine/picking';
import { contoursOf, faceAt, fillContours, sliceBody } from '@/engine/slice';
import { clipOf, directionOf, homeOf, PLANES, rangeOf } from '@/lib/section';
import { allSystems, useAtlas } from '@/store/useAtlas';
import { catalog } from '../catalog';

/** Same shape as the packs of loadPack. */
const pack = (...geometries) => {
  const ranges = [];
  let start = 0;
  geometries.forEach((g, index) => {
    ranges.push({ index, start, end: start + g.index.count, box: new Box3().setFromBufferAttribute(g.attributes.position) });
    start += g.index.count;
  });
  const all = mergeGeometries(geometries);
  return { position: all.attributes.position.array, elements: all.index.array, ranges };
};
const inverted = (g) => { g.index = new BufferAttribute(g.index.array.toReversed(), 1); return g; };
const areaOf = ({ points, triangles }) => {
  let sum = 0;
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [points[triangles[i]], points[triangles[i + 1]], points[triangles[i + 2]]];
    sum += Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
  }
  return sum;
};
const cutOf = (g, axis, at) => fillContours(contoursOf(g.attributes.position.array, g.index.array, 0, g.index.count, axis, at));

test.each([0, 1, 2])('a box cut across axis %s gives one filled rectangle of the right area', (axis) => {
  const size = [1, 2, 3];
  const g = new BoxGeometry(...size);
  expect(contoursOf(g.attributes.position.array, g.index.array, 0, g.index.count, axis, 0.1)).toHaveLength(1);
  expect(areaOf(cutOf(g, axis, 0.1))).toBeCloseTo(6 / size[axis]);
});

test('a plane that misses the mesh gives nothing', () => {
  const g = new BoxGeometry(1, 1, 1);
  expect(contoursOf(g.attributes.position.array, g.index.array, 0, g.index.count, 1, 3)).toEqual([]);
});

test('a hollow shape keeps its hole', () => {
  const shell = mergeGeometries([new BoxGeometry(4, 4, 4), inverted(new BoxGeometry(2, 2, 2))]);
  expect(areaOf(cutOf(shell, 1, 0.3))).toBeCloseTo(12);
});

test('two separate parts of one structure are both filled', () => {
  const g = mergeGeometries([new BoxGeometry(1, 1, 1), new BoxGeometry(1, 1, 1).translate(3, 0, 0)]);
  expect(areaOf(cutOf(g, 1, 0.2))).toBeCloseTo(2);
});

test('a small hole in the mesh is bridged', () => {
  const g = new SphereGeometry(1, 48, 32);
  const whole = areaOf(cutOf(g, 2, 0.013));
  const crossing = [];
  const p = g.attributes.position.array, e = g.index.array;
  for (let i = 0; i < e.length; i += 3) if (new Set([0, 1, 2].map((j) => p[e[i + j] * 3 + 2] > 0.013)).size > 1) crossing.push(i);
  const torn = new BufferAttribute(new Uint16Array([...e.slice(0, crossing[7]), ...e.slice(crossing[7] + 3)]), 1);
  g.index = torn;
  expect(areaOf(cutOf(g, 2, 0.013))).toBeCloseTo(whole, 1);
});

const nested = () => pack(new BoxGeometry(4, 4, 4), new BoxGeometry(1, 1, 1), new BoxGeometry(1, 1, 1).translate(0, 0, 9));

test('the smallest structure lies on top and is the one that gets hit', () => {
  const { faces, points, index, triangles } = sliceBody([nested()], () => true, { plane: 'coronal', at: 0.2 });
  expect(faces.map((f) => f.index)).toEqual([0, 1]);
  expect(index).toHaveLength(points.length / 3);
  expect(Math.max(...triangles)).toBeLessThan(points.length / 3);
  for (let i = 2; i < points.length; i += 3) expect(points[i]).toBeCloseTo(0.2);
  expect(faceAt(faces, 0, 0)).toBe(1);
  expect(faceAt(faces, 1.5, 1.5)).toBe(0);
  expect(faceAt(faces, 5, 5)).toBeNull();
});

test('only solid structures get a cut face', () => {
  expect(sliceBody([nested()], (i) => i === 1, { plane: 'coronal', at: 0 }).faces.map((f) => f.index)).toEqual([1]);
});

test('picking ignores the removed side and hits the cut face', () => {
  const packs = [nested()];
  const ray = new Ray(new Vector3(1.5, 0, 20), new Vector3(0, 0, -1));
  const cut = (flip) => { const section = { plane: 'coronal', at: 0.2, flip }; return { section, ...sliceBody(packs, () => true, section) }; };
  expect(pickStructure(ray, packs, () => true).point.z).toBeCloseTo(2);
  const hit = pickStructure(ray, packs, () => true, cut(false));
  expect([hit.index, hit.point.z]).toEqual([0, expect.closeTo(0.2)]);
  // Flipped, the front stays, so the front surface is hit as usual.
  expect(pickStructure(ray, packs, () => true, cut(true)).point.z).toBeCloseTo(2);
  // The structure in front of the plane is gone.
  const middle = new Ray(new Vector3(0, 0, 20), new Vector3(0, 0, -1));
  expect(pickStructure(middle, packs, () => true).index).toBe(2);
  expect(pickStructure(middle, packs, () => true, cut(false)).index).toBe(1);
});

test.each(Object.keys(PLANES))('the %s camera stands on the removed side, for both directions', (plane) => {
  for (const flip of [false, true]) {
    const section = { plane, at: homeOf(plane, catalog.bounds), flip };
    const { eye } = frameSection(section, catalog.bounds, 1.4);
    const [x, y, z, w] = clipOf(section);
    expect(eye[0] * x + eye[1] * y + eye[2] * z).toBeGreaterThan(w);
    expect(directionOf(section)[PLANES[plane].axis] * clipOf(section)[PLANES[plane].axis]).toBeGreaterThan(0);
  }
});

describe('section state', () => {
  const s = () => useAtlas.getState();
  beforeEach(() => s().reset());

  test('opens inside the body, moves, flips, resets and closes', () => {
    s().cut(catalog, 'transverse');
    const [from, to] = rangeOf('transverse', catalog.bounds);
    const { at } = s().section;
    expect(at).toBeGreaterThan(from);
    expect(at).toBeLessThan(to);
    s().moveCut(1);
    s().flipCut(catalog);
    expect(s().section).toEqual({ plane: 'transverse', at: 1, flip: true });
    s().cut(catalog, 'transverse');
    expect(s().section).toEqual({ plane: 'transverse', at, flip: false });
    s().closeCut();
    expect(s().section).toBeNull();
  });

  test('passes through the selected structure and follows a new one', () => {
    s().select('heart');
    s().cut(catalog, 'sagittal');
    const inside = (id) => { const b = catalog.get(id).bbox; return s().section.at > b[0] && s().section.at < b[3]; };
    expect(inside('heart')).toBe(true);
    s().locate(catalog, 'left-lung');
    expect(inside('left-lung')).toBe(true);
    expect(s().xray).toBe(false);
  });

  test('can show every system, and a reset closes the section', () => {
    s().cut(catalog, 'coronal');
    s().showEverySystem();
    expect(s().systems).toEqual(allSystems('solid'));
    s().reset();
    expect(s().section).toBeNull();
  });
});
