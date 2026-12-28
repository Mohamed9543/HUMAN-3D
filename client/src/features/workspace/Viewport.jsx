import { useCallback, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { NeutralToneMapping } from 'three';
import { Loader2, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { systemById } from '@/data/systems';
import { BodyModel } from '@/engine/BodyModel';
import { CalloutFinder, Callouts } from '@/engine/Callouts';
import { CameraRig } from '@/engine/CameraRig';
import { FOV, PRESETS } from '@/engine/framing';
import { Picker } from '@/engine/Picker';
import { StudioLight } from '@/engine/StudioLight';
import { computeAppearance, requiredPacks } from '@/lib/appearance';
import { hasWebGL } from '@/lib/hooks';
import { useAtlas } from '@/store/useAtlas';
import { SectionPanel } from './SectionPanel';
import { Toolbar } from './Toolbar';

// Space covered by the toolbar, so the feet are never behind it. The section controls sit on top of the toolbar.
const INSETS = { top: 12, bottom: 72 };
const INSETS_CUT = { top: 12, bottom: 196 };

export function Viewport({ catalog, root, camera }) {
  if (!hasWebGL()) return (
    <Message title="3D view unavailable">This browser could not start WebGL 2. Turn on hardware acceleration or try another browser. You can still search and read about every structure.</Message>
  );
  return (
    <ErrorBoundary fallback={<Message title="The 3D view stopped working">Reload the page to start it again. Search and descriptions still work.</Message>}>
      <Scene catalog={catalog} root={root} camera={camera} />
    </ErrorBoundary>
  );
}

function Message({ title, children }) {
  return (
    <div className="stage grid flex-1 place-items-center p-6" role="alert">
      <div className="max-w-sm space-y-2">
        <h2 className="text-lg">{title}</h2>
        <p className="text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}

function Scene({ catalog, root, camera }) {
  const { systems, hidden, isolated, selected, xray, hovered, tool, view, labels, retry, section } = useAtlas();
  // An isolated structure is alone on stage, so tinting it as the selection would only hide its colour.
  const lit = selected === isolated ? null : selected;
  const { hover, pick, select, setPack } = useAtlas.getState();
  const registry = useRef(new Map());
  const tip = useRef(null);
  const cut = useRef(null);
  const [layout, setLayout] = useState({ items: [], width: 0 });
  const [settled, setSettled] = useState(0);
  const [moving, setMoving] = useState(false);
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio, window.matchMedia('(pointer: coarse)').matches ? 1.5 : 2));

  const appearance = useMemo(
    () => computeAppearance(catalog, { systems, hidden, isolated, selected, xray }),
    [catalog, systems, hidden, isolated, selected, xray],
  );
  const packIds = useMemo(() => requiredPacks(catalog, systems), [catalog, systems]);

  // While an organ is the click target the tooltip names it; once inside, it names the part.
  const targetOf = useCallback((index) => {
    if (index == null) return null;
    const organ = catalog.organAt(index);
    const s = useAtlas.getState();
    const inside = organ && (s.isolated === organ.id || catalog.get(s.selected)?.parts.some((p) => organ.parts.includes(p)));
    return organ && !inside ? organ : catalog.unitAt(index);
  }, [catalog]);
  const onHover = useCallback((index, x, y) => {
    const unit = targetOf(index);
    hover(unit?.id ?? null);
    const el = tip.current;
    if (!el) return;
    el.hidden = !unit;
    if (!unit) return;
    const box = el.parentElement.getBoundingClientRect();
    el.textContent = unit.name;
    el.style.transform = `translate(${Math.min(x - box.left + 14, box.width - el.offsetWidth - 8)}px, ${Math.max(8, y - box.top - 34)}px)`;
  }, [hover, targetOf]);
  const onPick = useCallback((index) => pick(catalog, index), [catalog, pick]);
  const onRest = useCallback(() => { setMoving(false); setSettled((n) => n + 1); }, []);
  const onMove = useCallback(() => setMoving(true), []);

  return (
    <section className="stage relative min-h-0 min-w-0 flex-1 overflow-hidden" aria-label="3D anatomy viewer" data-testid="viewport">
      <Canvas
        frameloop="demand" dpr={dpr} camera={{ fov: FOV, near: 0.01, far: 30, position: [0, 0.87, 4] }}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping, toneMappingExposure: 1.02 }}
        style={{ touchAction: 'none' }}
      >
        <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(1, d - 0.5))} flipflops={2} />
        <StudioLight />
        <BodyModel catalog={catalog} packIds={packIds} appearance={appearance} selected={lit} hovered={lit === selected ? hovered : null} registry={registry} onStatus={setPack} retry={retry} section={section} cut={cut} />
        <CameraRig catalog={catalog} view={view} tool={tool} api={camera} onRest={onRest} onMove={onMove} insets={section ? INSETS_CUT : INSETS} section={section} />
        <Picker registry={registry} appearance={appearance} cut={cut} onHover={onHover} onPick={onPick} />
        {labels && <CalloutFinder catalog={catalog} registry={registry} appearance={appearance} selected={selected} settled={settled} section={section} cut={cut} bottom={section ? 210 : undefined} onLayout={setLayout} />}
      </Canvas>
      {labels && <Callouts layout={layout} moving={moving} onSelect={select} />}
      <div ref={tip} hidden className="pointer-events-none absolute top-0 left-0 rounded-md bg-raised px-2 py-1 text-[13px] whitespace-nowrap shadow-lg shadow-black/40" aria-hidden="true" />
      <Views />
      <Status catalog={catalog} />
      {section && <SectionPanel catalog={catalog} section={section} />}
      <Toolbar catalog={catalog} root={root} />
      <p className="sr-only" aria-live="polite">{catalog.get(selected)?.name ? `${catalog.get(selected).name} selected` : ''}</p>
    </section>
  );
}

function Views() {
  const view = useAtlas((s) => s.view);
  const look = useAtlas((s) => s.look);
  const current = view.type === 'preset' ? view.id : '';
  const panel = 'absolute top-3 right-3 rounded-lg border bg-panel/85 backdrop-blur-sm';
  return (
    <>
      <select aria-label="Camera view" value={current} onChange={(e) => look({ type: 'preset', id: e.target.value })} className={`${panel} h-10 px-2 text-sm md:hidden`}>
        <option value="" disabled>View</option>
        {Object.entries(PRESETS).map(([id, { name }]) => <option key={id} value={id}>{name}</option>)}
      </select>
      <div className={`${panel} hidden flex-col p-1 md:flex`} role="group" aria-label="Camera views">
        {Object.entries(PRESETS).map(([id, { name }], i) => (
          <button
            key={id} type="button" onClick={() => look({ type: 'preset', id })} title={`${name} view (${i + 1})`} aria-pressed={current === id}
            className="rounded-md px-2.5 py-1 text-left text-[13px] text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-accent aria-pressed:text-foreground"
          >
            {name.replace(' side', '')}
          </button>
        ))}
      </div>
    </>
  );
}

function Status({ catalog }) {
  const packs = useAtlas((s) => s.packs);
  const hidden = useAtlas((s) => s.hidden);
  const isolated = useAtlas((s) => s.isolated);
  const { retryPacks, showAll } = useAtlas.getState();
  const named = (status) => Object.keys(packs).filter((id) => packs[id] === status).map((id) => systemById[id].short.toLowerCase());
  const loading = named('loading');
  const failed = named('error');
  return (
    <div className="absolute top-3 left-3 flex max-w-[60%] flex-col items-start gap-2 text-[13px]" aria-live="polite">
      {loading.length > 0 && (
        <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading {loading.length > 2 ? `${loading.length} systems` : loading.join(' and ')}</p>
      )}
      {failed.length > 0 && (
        <div className="flex items-center gap-2 rounded-lg border bg-panel px-3 py-2" role="alert">
          <TriangleAlert className="size-4 shrink-0 text-warning" aria-hidden="true" />
          <span>The {failed.join(' and ')} model did not load.</span>
          <Button size="xs" variant="outline" onClick={retryPacks}>Retry</Button>
        </div>
      )}
      {(isolated || hidden.size > 0) && (
        <div className="flex items-center gap-2 rounded-lg border bg-panel/85 py-1 pr-1 pl-3 backdrop-blur-sm">
          <span>{isolated ? `Isolated: ${catalog.get(isolated).name}` : `${hidden.size} hidden`}</span>
          <Button size="xs" variant="secondary" onClick={showAll}>Show all</Button>
        </div>
      )}
    </div>
  );
}
