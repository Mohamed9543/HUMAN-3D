import { Box3, BufferAttribute, BufferGeometry, Matrix3, Sphere, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

/**
 * Loads one system pack and merges it into a single geometry, so a system costs one draw call however many structures it has.
 * Each vertex carries its structure index, and `ranges` keeps the triangles of each structure for picking.
 */
export function loadPack(catalog, system) {
  if (!cache.has(system)) {
    cache.set(system, loader.loadAsync(`${import.meta.env.BASE_URL}models/${catalog.packs[system].file}`)
      .then((gltf) => merge(catalog, system, gltf.scene))
      .catch((e) => { cache.delete(system); throw e; }));
  }
  return cache.get(system);
}

function merge(catalog, system, scene) {
  scene.updateMatrixWorld(true);
  const index = new Map(catalog.structures.map((s, i) => [s.id, i]));
  const meshes = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    // The loader puts the name on the node, which is the mesh itself for single-primitive nodes.
    const i = index.get(o.name) ?? index.get(o.parent?.name);
    if (i !== undefined) meshes.push([i, o]);
  });
  const vertices = meshes.reduce((n, [, m]) => n + m.geometry.attributes.position.count, 0);
  const triangles = meshes.reduce((n, [, m]) => n + m.geometry.index.count, 0);
  const position = new Float32Array(vertices * 3);
  const normal = new Int8Array(vertices * 4);
  const ao = new Uint8Array(vertices);
  const id = new Uint16Array(vertices);
  const elements = new Uint32Array(triangles);
  const ranges = [];
  const v = new Vector3();
  const normalMatrix = new Matrix3();
  let vo = 0, io = 0;
  for (const [i, mesh] of meshes) {
    const { attributes: a, index: idx } = mesh.geometry;
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    for (let k = 0; k < a.position.count; k++) {
      v.fromBufferAttribute(a.position, k).applyMatrix4(mesh.matrixWorld).toArray(position, (vo + k) * 3);
      v.fromBufferAttribute(a.normal, k).applyMatrix3(normalMatrix).normalize().multiplyScalar(127);
      normal.set([v.x, v.y, v.z, 0], (vo + k) * 4);
      ao[vo + k] = a._ao ? a._ao.getX(k) * 255 : 255;
      id[vo + k] = i;
    }
    for (let k = 0; k < idx.count; k++) elements[io + k] = idx.getX(k) + vo;
    ranges.push({ index: i, start: io, end: io + idx.count, box: new Box3().setFromArray(position.subarray(vo * 3, (vo + a.position.count) * 3)) });
    vo += a.position.count;
    io += idx.count;
    mesh.geometry.dispose();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
  geometry.setAttribute('aAo', new BufferAttribute(ao, 1, true));
  geometry.setAttribute('aIndex', new BufferAttribute(id, 1));
  geometry.setIndex(new BufferAttribute(elements, 1));
  geometry.boundingBox = ranges.reduce((b, r) => b.union(r.box), new Box3());
  geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new Sphere());
  return { system, geometry, ranges, position, elements };
}
