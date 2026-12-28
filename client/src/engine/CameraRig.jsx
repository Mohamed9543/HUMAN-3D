import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { CameraControls, CameraControlsImpl } from '@react-three/drei';
import { directionOf, PLANES } from '@/lib/section';
import { frameBox, framePreset, frameSection } from './framing';

const { ACTION } = CameraControlsImpl;
const LEFT = { rotate: ACTION.ROTATE, pan: ACTION.TRUCK, zoom: ACTION.DOLLY };
const TOUCH = { rotate: ACTION.TOUCH_ROTATE, pan: ACTION.TOUCH_TRUCK, zoom: ACTION.TOUCH_DOLLY };

const NONE = { top: 0, bottom: 0 };

/**
 * Orbit controls plus animated moves to a preset view or to a structure. `api` exposes zoom steps for the keyboard.
 * `insets` are the pixels covered by overlays: the picture is centred in what remains.
 * `wheel={false}` leaves the wheel to the page, for viewers inside a scrolling layout.
 */
export function CameraRig({ catalog, view, tool, api, onRest, onMove, insets = NONE, section = null, wheel = true }) {
  const controls = useRef(null);
  const size = useThree((s) => s.size);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const aspect = size.width / size.height;
  const first = useRef(true);
  const fit = Math.max(0.5, 1 - (insets.top + insets.bottom) / size.height);
  const latest = useRef();
  latest.current = [aspect, fit];
  const framed = useRef(null); // the shape the camera was last framed for
  const cut = useRef();
  cut.current = section;

  useEffect(() => {
    camera.setViewOffset(size.width, size.height, 0, (insets.bottom - insets.top) / 2, size.width, size.height);
    invalidate();
    return () => camera.clearViewOffset();
  }, [camera, size, insets, invalidate]);

  const frame = () => (view.type === 'section' && cut.current
    ? frameSection(cut.current, catalog.bounds, ...latest.current)
    : view.type === 'focus' && catalog.get(view.id)?.bbox
      ? frameBox(catalog.get(view.id).bbox, catalog.bounds, ...latest.current, cut.current && directionOf(cut.current), view.alone ? 0.004 : undefined)
      : framePreset(view.type === 'preset' ? view.id : 'front', catalog.bounds, ...latest.current));

  useEffect(() => {
    framed.current = `${aspect} ${fit}`;
    if (view.type === 'free') return;
    const c = controls.current;
    const f = frame();
    const smooth = !first.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    c.normalizeRotations?.();
    c.setLookAt(...f.eye, ...f.target, smooth);
    first.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, catalog]);

  // The camera travels with a transverse cut, which would otherwise slide out of view.
  const height = section && PLANES[section.plane].axis === 1 ? section.at : null;
  const last = useRef({ view, height });
  useEffect(() => {
    const before = last.current;
    last.current = { view, height };
    if (view !== before.view || height === null || before.height === null) return;
    const c = controls.current;
    const t = c.getTarget(new Vector3());
    c.moveTo(t.x, t.y + height - before.height, t.z, false);
  }, [view, height]);

  // Refit the whole body when the layout changes shape; a focused structure keeps its framing.
  useEffect(() => {
    // A new view that comes with the change has already been framed, and is still moving there.
    if (framed.current === `${aspect} ${fit}` || (view.type !== 'preset' && view.type !== 'section')) return;
    framed.current = `${aspect} ${fit}`;
    const f = frame();
    controls.current.setLookAt(...f.eye, ...f.target, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aspect, fit]);

  useEffect(() => {
    if (!api) return;
    api.current = {
      zoom: (f) => controls.current.dolly(controls.current.distance * f, true),
      orbit: (x, y) => controls.current.rotate(x, y, true),
    };
  }, [api]);

  return (
    <CameraControls
      ref={controls} makeDefault smoothTime={0.32} draggingSmoothTime={0.09} minDistance={view.alone ? 0.02 : 0.06} maxDistance={9} dollyToCursor
      mouseButtons-left={LEFT[tool]} mouseButtons-right={ACTION.TRUCK} mouseButtons-middle={ACTION.TRUCK} mouseButtons-wheel={wheel ? ACTION.DOLLY : ACTION.NONE}
      touches-one={TOUCH[tool]} touches-two={ACTION.TOUCH_DOLLY_TRUCK} touches-three={ACTION.TOUCH_TRUCK}
      onRest={onRest} onSleep={onRest} onWake={onMove}
    />
  );
}
