import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { NeutralToneMapping } from 'three';
import { BodyModel } from '@/engine/BodyModel';
import { FOV } from '@/engine/framing';
import { StudioLight } from '@/engine/StudioLight';
import { computeAppearance, requiredPacks } from '@/lib/appearance';
import { cameraAt, STEPS } from './steps';

const NONE = { hidden: new Set(), isolated: null, selected: null, xray: false };

/** The live body behind the opening. `progress` is a motion value that counts scroll stops. */
export default function LandingBody({ catalog, step, progress, onReady }) {
  const registry = useRef(new Map());
  const { systems } = STEPS[step];
  const appearance = useMemo(() => computeAppearance(catalog, { ...NONE, systems }), [catalog, systems]);
  // The next stop loads while the visitor reads the current one.
  const packIds = useMemo(() => [...new Set([systems, STEPS[Math.min(step + 1, STEPS.length - 1)].systems].flatMap((s) => requiredPacks(catalog, s)))], [catalog, systems, step]);
  return (
    <Canvas
      frameloop="demand" dpr={[1, 1.5]} camera={{ fov: FOV, near: 0.01, far: 20 }} style={{ touchAction: 'pan-y' }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping, toneMappingExposure: 1.02 }}
      aria-hidden="true"
    >
      <StudioLight />
      <BodyModel catalog={catalog} packIds={packIds} appearance={appearance} registry={registry} onStatus={(id, s) => id === 'muscular' && s === 'ready' && onReady()} speed={5} />
      <ScrollCamera progress={progress} />
    </Canvas>
  );
}

function ScrollCamera({ progress }) {
  const { camera, gl, size, invalidate } = useThree();
  const now = useRef(null);
  const drag = useRef({ yaw: 0, from: null });
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);

  useEffect(() => {
    const wide = size.width >= 768;
    // Beside the text on wide screens, above it on narrow ones.
    camera.setViewOffset(size.width, size.height, wide ? -size.width * 0.2 : 0, wide ? 0 : size.height * 0.16, size.width, size.height);
    invalidate();
  }, [camera, size, invalidate]);

  useEffect(() => progress.on('change', () => invalidate()), [progress, invalidate]);

  useEffect(() => {
    const el = gl.domElement;
    const down = (e) => { drag.current.from = { x: e.clientX, yaw: drag.current.yaw }; el.setPointerCapture(e.pointerId); };
    const move = (e) => {
      const { from } = drag.current;
      if (!from) return;
      drag.current.yaw = from.yaw - (e.clientX - from.x) * 0.008;
      invalidate();
    };
    const up = () => { drag.current.from = null; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
  }, [gl, invalidate]);

  useFrame((_, dt) => {
    const goal = cameraAt(progress.get());
    goal.yaw += drag.current.yaw;
    if (size.width < 768) goal.distance *= 1.6;
    now.current ??= { ...goal };
    const c = now.current;
    const k = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 7);
    let moving = false;
    for (const key of Object.keys(goal)) {
      const d = goal[key] - c[key];
      if (Math.abs(d) > 0.0005) { c[key] += d * k; moving = true; } else c[key] = goal[key];
    }
    camera.position.set(Math.sin(c.yaw) * c.distance, c.y + c.distance * 0.03, Math.cos(c.yaw) * c.distance);
    camera.lookAt(0, c.y, 0);
    if (moving) invalidate();
  });
  return null;
}
