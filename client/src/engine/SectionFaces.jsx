import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry } from 'three';
import { PLANES } from '@/lib/section';

const geometryOf = (position, index, elements) => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  if (index) g.setAttribute('aIndex', new BufferAttribute(index, 1));
  if (elements) g.setIndex(new BufferAttribute(elements, 1));
  return g;
};

/** Corners of the section plane, slightly larger than the body. */
function frameOf({ plane, at }, bounds) {
  const { axis } = PLANES[plane];
  const U = (axis + 1) % 3, V = (axis + 2) % 3, pad = 0.03;
  return new Float32Array([[U, V], [U + 3, V], [U + 3, V + 3], [U, V + 3]].flatMap(([u, v]) => {
    const p = [];
    p[axis] = at;
    p[U] = bounds[u] + (u > 2 ? pad : -pad);
    p[V] = bounds[v] + (v > 2 ? pad : -pad);
    return p;
  }));
}

export function SectionFaces({ slice, materials, bounds }) {
  const { face, edge, frame } = useMemo(() => ({
    face: geometryOf(slice.points, slice.index, slice.triangles),
    edge: geometryOf(slice.edge, slice.edgeIndex),
    frame: geometryOf(frameOf(slice.section, bounds)),
  }), [slice, bounds]);
  useEffect(() => () => { face.dispose(); edge.dispose(); frame.dispose(); }, [face, edge, frame]);
  return (
    <>
      <mesh geometry={face} material={materials.face} renderOrder={0.5} frustumCulled={false} dispose={null} />
      <lineSegments geometry={edge} material={materials.edge} renderOrder={0.6} frustumCulled={false} dispose={null} />
      {/* The faces wrote no depth, so this pass does: translucent shells behind the cut must stay behind it. */}
      <mesh geometry={face} renderOrder={0.7} frustumCulled={false}><meshBasicMaterial colorWrite={false} side={2} /></mesh>
      <lineLoop geometry={frame} renderOrder={2} frustumCulled={false}><lineBasicMaterial color="#38bdf8" transparent opacity={0.35} /></lineLoop>
    </>
  );
}
