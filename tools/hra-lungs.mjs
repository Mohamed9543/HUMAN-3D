// BodyParts3D has bronchi and pulmonary vessels but no lung surfaces. The lobes come from the Human Reference Atlas
// (Visible Human male, CC BY 4.0) and are scaled to this rib cage. The fit is approximate, and the app says so.
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';

const LOBES = [
  { id: 'FMA7333', name: 'upper lobe of right lung', re: /right_(apical|posterior|anterior)_bronchopulmonary/ },
  { id: 'FMA7383', name: 'middle lobe of right lung', re: /right_(lateral|medial)_bronchopulmonary/ },
  { id: 'FMA7337', name: 'lower lobe of right lung', re: /right_(superior|\w+_basal)_bronchopulmonary/ },
  { id: 'FMA7370', name: 'upper lobe of left lung', re: /left_(apical|posterior|anterior|lingula_\w+)_bronchopulmonary/ },
  { id: 'FMA7371', name: 'lower lobe of left lung', re: /left_(superior|\w+_basal)_bronchopulmonary/ },
];

// Landmarks in metres. Vertical: the carina is the fixed point, and the apex reaches just above the first rib.
// Horizontal and depth: the lungs fill the inner face of ribs 5 to 8.
const FIT = {
  x: (x) => (x - 0.0045) * 0.94,
  y: (y) => 1.29 + (y - 0.535) * 1.12,
  z: (z) => 0.014 + (z + 0.092) * 0.87,
};

export async function loadLungs(src, weld) {
  const doc = await new NodeIO().read(join(src, '3d-vh-m-lung.glb'));
  const nodes = doc.getRoot().listNodes().filter((n) => n.getMesh());
  return LOBES.map(({ id, name, re }) => {
    const pos = [], idx = [];
    const used = nodes.filter((n) => re.test(n.getName()));
    if (!used.length) throw new Error(`No segments found for the ${name}`);
    for (const node of used) for (const prim of node.getMesh().listPrimitives()) {
      const base = pos.length / 3;
      const p = prim.getAttribute('POSITION');
      const v = [0, 0, 0];
      for (let i = 0; i < p.getCount(); i++) { p.getElement(i, v); pos.push(FIT.x(v[0]), FIT.y(v[1]), FIT.z(v[2])); }
      for (const i of prim.getIndices().getArray()) idx.push(base + i);
    }
    return { id, name, elements: [], source: 'hra', concepts: new Set([id]), system: 'respiratory', group: 'Lungs', mesh: weld(pos, idx) };
  });
}
