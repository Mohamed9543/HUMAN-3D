// Bakes ambient occlusion per vertex for one asset pack, so the viewer gets soft contact shading at no runtime cost.
import { parentPort, workerData } from 'node:worker_threads';
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const { positions, normals, indices, rays, reach, from, to } = workerData;
const geo = new BufferGeometry();
geo.setAttribute('position', new BufferAttribute(positions, 3));
geo.setIndex(new BufferAttribute(indices, 1));
const bvh = new MeshBVH(geo, { indirect: true });

const dirs = Array.from({ length: rays }, (_, i) => {
  // cosine-weighted Fibonacci hemisphere
  const u = (i + 0.5) / rays;
  const phi = i * Math.PI * (3 - Math.sqrt(5));
  return [Math.cos(phi) * Math.sqrt(u), Math.sin(phi) * Math.sqrt(u), Math.sqrt(1 - u)];
});
const ao = new Uint8Array(to - from);
const n = new Vector3(), t = new Vector3(), b = new Vector3(), ray = new Ray();
for (let i = from; i < to; i++) {
  n.fromArray(normals, i * 3);
  t.set(Math.abs(n.x) > 0.9 ? 0 : 1, Math.abs(n.x) > 0.9 ? 1 : 0, 0).cross(n).normalize();
  b.crossVectors(n, t);
  ray.origin.fromArray(positions, i * 3).addScaledVector(n, 0.0006);
  let open = 0;
  for (const [x, y, z] of dirs) {
    ray.direction.set(0, 0, 0).addScaledVector(t, x).addScaledVector(b, y).addScaledVector(n, z).normalize();
    const hit = bvh.raycastFirst(ray, DoubleSide, 0, reach);
    open += hit ? hit.distance / reach : 1;
  }
  ao[i - from] = Math.round((open / rays) * 255);
}
parentPort.postMessage(ao, [ao.buffer]);
