import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Raycaster, Vector2 } from 'three';
import { pickStructure } from './picking';

/** Hover and click selection. A press that moves more than a few pixels is a camera gesture, not a click. */
export function Picker({ registry, appearance, cut, onHover, onPick }) {
  const { gl, camera } = useThree();
  useEffect(() => {
    const el = gl.domElement;
    const caster = new Raycaster();
    let frame = 0, down = null;
    const at = (e) => {
      const r = el.getBoundingClientRect();
      caster.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      return pickStructure(caster.ray, registry.current.values(), (i) => appearance[i] === 1, cut.current)?.index ?? null;
    };
    const move = (e) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) down.moved = true;
      if (e.pointerType === 'touch' || e.buttons) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const index = at(e);
        el.style.cursor = index == null ? '' : 'pointer';
        onHover(index, e.clientX, e.clientY);
      });
    };
    const leave = () => { cancelAnimationFrame(frame); onHover(null); };
    const press = (e) => { down = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, moved: false } : null; if (e.pointerType !== 'touch') onHover(null); };
    const release = (e) => { if (down && !down.moved && e.isPrimary) onPick(at(e)); down = null; };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('pointerdown', press);
    window.addEventListener('pointerup', release);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointerdown', press);
      window.removeEventListener('pointerup', release);
    };
  }, [gl, camera, registry, appearance, cut, onHover, onPick]);
  return null;
}
