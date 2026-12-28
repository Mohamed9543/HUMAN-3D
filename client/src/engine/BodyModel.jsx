import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { clipOf } from '@/lib/section';
import { createBodyMaterials, SPLIT } from './bodyMaterial';
import { loadPack } from './packs';
import { SectionFaces } from './SectionFaces';
import { sliceBody } from './slice';

/**
 * Draws every requested pack and eases each structure toward its target opacity and highlight.
 * `registry` is a ref to a Map that receives the loaded packs, for picking and labels.
 * `section` cuts the body with a plane, and `cut` is a ref that receives the resulting faces.
 */
export function BodyModel({ catalog, packIds, appearance, selected, hovered, registry, onStatus, retry = 0, speed = 9, section = null, cut }) {
  const materials = useMemo(() => createBodyMaterials(catalog), [catalog]);
  useEffect(() => () => materials.dispose(), [materials]);
  const invalidate = useThree((s) => s.invalidate);
  const [packs, setPacks] = useState([]);
  const current = useRef(null);
  const meshes = useRef(new Map());
  const stale = useRef(true);
  const wanted = packIds.join();

  useEffect(() => {
    let live = true;
    for (const id of wanted ? wanted.split(',') : []) {
      if (registry.current.has(id)) continue;
      onStatus?.(id, 'loading');
      loadPack(catalog, id).then((pack) => {
        if (!live) return;
        registry.current.set(id, pack);
        setPacks([...registry.current.values()]);
        onStatus?.(id, 'ready');
        invalidate();
      }, () => live && onStatus?.(id, 'error'));
    }
    return () => { live = false; };
  }, [wanted, catalog, registry, onStatus, invalidate, retry]);

  const target = useMemo(() => {
    const glow = new Float32Array(appearance.length);
    if (hovered != null) for (const i of catalog.get(hovered)?.parts ?? []) glow[i] = 0.4;
    if (selected) for (const i of catalog.get(selected)?.parts ?? []) glow[i] = 1;
    return { opacity: appearance, glow };
  }, [appearance, catalog, selected, hovered]);
  useEffect(() => { stale.current = true; invalidate(); }, [target, packs, invalidate]);

  const slice = useMemo(() => section && { section, ...sliceBody(packs, (i) => appearance[i] === 1, section) }, [section, packs, appearance]);
  useEffect(() => {
    materials.cut.set(...(section ? clipOf(section) : [0, 0, 0, 0]));
    if (cut) cut.current = slice;
    invalidate();
  }, [slice, section, cut, materials, invalidate]);

  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  useFrame((_, dt) => {
    const n = appearance.length;
    current.current ??= { opacity: new Float32Array(n), glow: new Float32Array(n) };
    const { opacity, glow } = current.current;
    // After an idle period the first frame reports a long dt, so it is capped to keep transitions smooth.
    const k = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * speed);
    let moving = false;
    for (let i = 0; i < n; i++) {
      const dO = target.opacity[i] - opacity[i];
      const dG = target.glow[i] - glow[i];
      if (!dO && !dG) continue;
      moving = true;
      opacity[i] = Math.abs(dO) < 0.012 ? target.opacity[i] : opacity[i] + dO * k;
      glow[i] = Math.abs(dG) < 0.02 ? target.glow[i] : glow[i] + dG * Math.min(1, k * 1.8);
      materials.state[i * 4] = Math.round(opacity[i] * 255);
      materials.state[i * 4 + 1] = Math.round(glow[i] * 255);
    }
    if (moving) { materials.stateTexture.needsUpdate = true; invalidate(); }
    // Skip the draw calls, and their vertex work, of passes that have nothing to show.
    if (moving || stale.current) {
      stale.current = moving;
      for (const pack of packs) {
        const pair = meshes.current.get(pack.system);
        pair.solid.visible = pack.ranges.some((r) => opacity[r.index] >= SPLIT - 0.01);
        pair.ghost.visible = pack.ranges.some((r) => opacity[r.index] > 0 && opacity[r.index] < SPLIT + 0.01);
      }
    }
  });

  return <>{packs.map(({ system, geometry }) => (
    <group key={system} dispose={null} ref={(g) => { if (g) meshes.current.set(system, { solid: g.children[0], ghost: g.children[1] }); }}>
      <mesh geometry={geometry} material={materials.solid} />
      <mesh geometry={geometry} material={materials.ghost} renderOrder={1} />
    </group>
  ))}{slice && <SectionFaces slice={slice} materials={materials} bounds={catalog.bounds} />}</>;
}
