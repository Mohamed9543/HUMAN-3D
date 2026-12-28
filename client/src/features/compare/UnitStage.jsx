import { useCallback, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { NeutralToneMapping } from 'three';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { BodyModel } from '@/engine/BodyModel';
import { CameraRig } from '@/engine/CameraRig';
import { FOV } from '@/engine/framing';
import { StudioLight } from '@/engine/StudioLight';
import { SOLID } from '@/lib/appearance';
import { hasWebGL } from '@/lib/hooks';

const Notice = ({ children }) => <div className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-muted-foreground"><div>{children}</div></div>;

/** One structure alone on stage. It can be turned, and the page keeps scrolling with the wheel. */
export function UnitStage({ catalog, unit, label = `3D model of ${unit.name}. Drag to turn it.` }) {
  return (
    <div className="stage relative h-48 overflow-hidden rounded-lg border sm:h-72 lg:h-96" data-testid="stage">
      {!unit.available ? <Notice>No 3D model yet. {unit.content.unavailable}</Notice>
        : !hasWebGL() ? <Notice>The 3D view needs WebGL 2, which this browser could not start.</Notice>
          : <ErrorBoundary fallback={<Notice>The 3D view stopped working. Reload the page to start it again.</Notice>}><Scene catalog={catalog} unit={unit} label={label} /></ErrorBoundary>}
    </div>
  );
}

function Scene({ catalog, unit, label }) {
  const registry = useRef(new Map());
  const [packs, setPacks] = useState({});
  const [retry, setRetry] = useState(0);
  const onStatus = useCallback((id, status) => setPacks((p) => ({ ...p, [id]: status })), []);
  const { appearance, packIds, view } = useMemo(() => {
    const out = new Float32Array(catalog.structures.length);
    for (const i of unit.parts) out[i] = SOLID;
    return { appearance: out, packIds: [...new Set(unit.parts.map((i) => catalog.structures[i].system))], view: { type: 'focus', id: unit.id, alone: true } };
  }, [catalog, unit]);
  const status = packIds.map((id) => packs[id]);
  return (
    <>
      <div role="img" aria-label={label} className="absolute inset-0 cursor-grab active:cursor-grabbing">
        <Canvas
          frameloop="demand" dpr={Math.min(window.devicePixelRatio, 2)} camera={{ fov: FOV, near: 0.01, far: 30, position: [0, 0.87, 4] }}
          gl={{ antialias: true, toneMapping: NeutralToneMapping, toneMappingExposure: 1.02 }} style={{ touchAction: 'none' }}
        >
          <StudioLight />
          <BodyModel catalog={catalog} packIds={packIds} appearance={appearance} registry={registry} onStatus={onStatus} retry={retry} />
          <CameraRig catalog={catalog} view={view} tool="rotate" wheel={false} />
        </Canvas>
      </div>
      {status.includes('error') ? (
        <Notice><p role="alert">The 3D model did not load.</p><Button size="sm" variant="secondary" className="mt-3" onClick={() => setRetry((n) => n + 1)}>Try again</Button></Notice>
      ) : status.some((s) => s !== 'ready') && (
        <Notice><p role="status" className="flex items-center gap-2"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading model</p></Notice>
      )}
    </>
  );
}
