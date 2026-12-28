import { Vector3 } from 'three';
import { clipOf, PLANES } from '@/lib/section';
import { faceAt } from './slice';

const a = new Vector3(), b = new Vector3(), c = new Vector3(), hit = new Vector3(), onBox = new Vector3();

/**
 * Nearest solid structure along a ray. Hidden and translucent structures are skipped, so clicks pass through ghosts.
 * Boxes are tested first, nearest first, which leaves only a handful of structures for the triangle test.
 * `cut` is the current section with its faces: the removed side is ignored and the cut faces can be hit.
 */
export function pickStructure(ray, packs, isSolid, cut = null) {
  const clip = cut && clipOf(cut.section);
  const removed = (p) => clip && p.x * clip[0] + p.y * clip[1] + p.z * clip[2] > clip[3];
  const candidates = [];
  for (const pack of packs) for (const range of pack.ranges) {
    if (!isSolid(range.index)) continue;
    const near = range.box.containsPoint(ray.origin) ? 0 : ray.intersectBox(range.box, onBox)?.distanceTo(ray.origin);
    if (near !== undefined) candidates.push([near, range, pack]);
  }
  candidates.sort((x, y) => x[0] - y[0]);
  let best = cut && removed(ray.origin) ? pickFace(ray, cut) : null;
  for (const [near, range, { position, elements }] of candidates) {
    if (best && near > best.distance) break;
    for (let i = range.start; i < range.end; i += 3) {
      a.fromArray(position, elements[i] * 3); b.fromArray(position, elements[i + 1] * 3); c.fromArray(position, elements[i + 2] * 3);
      if (!ray.intersectTriangle(a, b, c, true, hit) || removed(hit)) continue;
      const distance = hit.distanceTo(ray.origin);
      if (!best || distance < best.distance) best = { index: range.index, distance, point: hit.clone() };
    }
  }
  return best;
}

function pickFace(ray, { section, faces }) {
  const { axis } = PLANES[section.plane];
  const distance = (section.at - ray.origin.getComponent(axis)) / ray.direction.getComponent(axis);
  if (!(distance > 0 && distance < Infinity)) return null;
  const point = ray.at(distance, new Vector3());
  const index = faceAt(faces, point.getComponent((axis + 1) % 3), point.getComponent((axis + 2) % 3));
  return index === null ? null : { index, distance, point };
}
