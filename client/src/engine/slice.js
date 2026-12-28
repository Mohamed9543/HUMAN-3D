import { ShapeUtils, Vector2 } from 'three';
import { PLANES } from '@/lib/section';

const key = (u, v) => Math.round(u * 1e6) * 1e7 + Math.round(v * 1e6);

/** Even-odd test of a point against one closed loop. */
function inLoop(x, y, loop) {
  let odd = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i], b = loop[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
  }
  return odd;
}

/**
 * Closed contours where the triangles `start..end` cross the plane `axis = at`, in the plane's own 2D coordinates.
 * Each crossed triangle gives one directed segment. Segments join where they share a point, which works across
 * duplicated vertices because both sides compute that point from the same two positions.
 */
export function contoursOf(position, elements, start, end, axis, at) {
  const U = (axis + 1) % 3, V = (axis + 2) % 3;
  const from = [], to = [];
  for (let i = start; i < end; i += 3) {
    const t = [elements[i] * 3, elements[i + 1] * 3, elements[i + 2] * 3];
    const above = t.map((p) => position[p + axis] > at);
    if (above[0] === above[1] && above[1] === above[2]) continue;
    let a, b;
    for (let j = 0; j < 3; j++) {
      const k = (j + 1) % 3;
      if (above[j] === above[k]) continue;
      const [lo, hi] = above[j] ? [t[k], t[j]] : [t[j], t[k]];
      const f = (at - position[lo + axis]) / (position[hi + axis] - position[lo + axis]);
      const point = new Vector2(position[lo + U] + (position[hi + U] - position[lo + U]) * f, position[lo + V] + (position[hi + V] - position[lo + V]) * f);
      if (above[j]) b = point; else a = point;
    }
    if (key(a.x, a.y) !== key(b.x, b.y)) { from.push(a); to.push(b); }
  }

  const starting = new Map();
  const arrivals = new Set(to.map((p) => key(p.x, p.y)));
  from.forEach((p, i) => { const k = key(p.x, p.y); const list = starting.get(k); if (list) list.push(i); else starting.set(k, [i]); });
  const used = new Uint8Array(from.length);
  const closed = [], open = [];
  const walk = (first) => {
    const line = [];
    let i = first;
    while (i !== undefined) {
      used[i] = 1;
      line.push(from[i]);
      const next = starting.get(key(to[i].x, to[i].y))?.find((n) => !used[n]);
      if (next === undefined) {
        if (key(to[i].x, to[i].y) === key(from[first].x, from[first].y)) closed.push(line);
        else { line.push(to[i]); open.push(line); }
      }
      i = next;
    }
  };
  // Contours that begin at a hole in the mesh come first, so they are followed from their true beginning.
  from.forEach((p, i) => { if (!used[i] && !arrivals.has(key(p.x, p.y))) walk(i); });
  from.forEach((_, i) => { if (!used[i]) walk(i); });

  // A few meshes, such as the lungs, have small holes. Bridge each gap to the nearest beginning.
  while (open.length) {
    const line = open.pop();
    for (;;) {
      const tail = line[line.length - 1];
      let best = -1, distance = tail.distanceToSquared(line[0]);
      open.forEach((o, i) => { const d = tail.distanceToSquared(o[0]); if (d < distance) { distance = d; best = i; } });
      if (best < 0) break;
      line.push(...open.splice(best, 1)[0]);
    }
    closed.push(line);
  }
  return closed.filter((l) => l.length > 2);
}

/** Fills contours: outer loops and holes are told apart by their winding, which follows the mesh's outward faces. */
export function fillContours(loops) {
  const areas = loops.map((l) => ShapeUtils.area(l));
  const sign = Math.sign(areas.reduce((a, b) => a + b, 0)) || 1;
  const outers = [], holes = [];
  loops.forEach((l, i) => (areas[i] * sign > 0 ? outers : holes).push({ loop: l, area: Math.abs(areas[i]), holes: [] }));
  outers.sort((a, b) => a.area - b.area);
  for (const h of holes) outers.find((o) => o.area > h.area && inLoop(h.loop[0].x, h.loop[0].y, o.loop))?.holes.push(h.loop);
  const points = [], triangles = [];
  for (const o of outers) {
    const base = points.length;
    const faces = ShapeUtils.triangulateShape(o.loop, o.holes);
    points.push(...o.loop, ...o.holes.flat());
    for (const f of faces) triangles.push(f[0] + base, f[1] + base, f[2] + base);
  }
  return { points, triangles, area: outers.reduce((n, o) => n + o.area, 0) };
}

/**
 * Cuts every solid structure with the section plane. Returns buffers for the cut faces and their outlines, ordered from
 * the largest face to the smallest, so that a structure drawn later lies on top of the one that contains it.
 */
export function sliceBody(packs, isSolid, { plane, at }) {
  const { axis } = PLANES[plane];
  const U = (axis + 1) % 3, V = (axis + 2) % 3;
  const faces = [];
  for (const { ranges, position, elements } of packs) for (const r of ranges) {
    if (!isSolid(r.index) || r.box.min.getComponent(axis) >= at || r.box.max.getComponent(axis) <= at) continue;
    const loops = contoursOf(position, elements, r.start, r.end, axis, at);
    if (loops.length) faces.push({ index: r.index, loops, ...fillContours(loops) });
  }
  faces.sort((a, b) => b.area - a.area);

  const total = faces.reduce((n, f) => n + f.points.length, 0);
  const points = new Float32Array(total * 3), index = new Float32Array(total);
  const triangles = [], edge = [], edgeIndex = [];
  const put = (out, i, p) => { out[i + axis] = at; out[i + U] = p.x; out[i + V] = p.y; };
  let n = 0;
  for (const f of faces) {
    for (const t of f.triangles) triangles.push(t + n);
    for (const p of f.points) { put(points, n * 3, p); index[n++] = f.index; }
    for (const l of f.loops) l.forEach((p, i) => {
      put(edge, edge.length, p); put(edge, edge.length, l[(i + 1) % l.length]);
      edgeIndex.push(f.index, f.index);
    });
  }
  return { faces, points, index, triangles: new Uint32Array(triangles), edge: new Float32Array(edge), edgeIndex: new Float32Array(edgeIndex) };
}

/** The structure whose cut face holds a point of the plane. The smallest face wins, as it is the one on top. */
export function faceAt(faces, u, v) {
  for (let i = faces.length - 1; i >= 0; i--) {
    if (faces[i].loops.reduce((odd, l) => odd !== inLoop(u, v, l), false)) return faces[i].index;
  }
  return null;
}
