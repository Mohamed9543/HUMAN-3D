import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Raycaster, Vector2, Vector3 } from 'three';
import { layoutCallouts } from './labelLayout';
import { pickStructure } from './picking';

const EDGE = 16;

/** Finds the structures that can really be seen from here and lays their labels out. Runs whenever the camera comes to rest. */
export function CalloutFinder({ catalog, registry, appearance, selected, settled, section, cut, bottom, onLayout }) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const caster = useRef(new Raycaster());

  useEffect(() => {
    const solid = (i) => appearance[i] === 1;
    const focus = catalog.get(selected);
    const pool = focus?.kind === 'organ'
      ? focus.parts.map((i) => catalog.unitAt(i))
      : catalog.units.filter((u) => u.available && u.pickable && u.content);
    const v = new Vector3(), ndc = new Vector2();
    const anchors = [];
    const packs = [...registry.current.values()];
    camera.updateMatrixWorld();
    for (const u of pool) {
      if (!u.parts.some(solid)) continue;
      const b = u.bbox;
      v.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2).project(camera);
      if (Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.92 || v.z > 1) continue;
      caster.current.setFromCamera(ndc.set(v.x, v.y), camera);
      const hit = pickStructure(caster.current.ray, packs, solid, cut.current);
      if (!hit || !u.parts.includes(hit.index)) continue;
      anchors.push({
        id: u.id, name: u.name, size: Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) + (u.kind === 'organ' ? 1 : 0),
        x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height,
      });
    }
    onLayout({ width: size.width, items: layoutCallouts(anchors, { width: size.width, height: size.height, bottom }) });
  }, [catalog, registry, appearance, selected, settled, section, cut, bottom, camera, size, onLayout]);
  return null;
}

/** The labels themselves: ordinary buttons over the canvas, so they can be read, focused and clicked. */
export function Callouts({ layout: { items, width }, moving, onSelect }) {
  const column = Math.min(190, width * 0.3);
  return (
    <div className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${moving ? 'opacity-0' : 'opacity-100'}`} data-testid="labels">
      <svg className="absolute inset-0 size-full" aria-hidden="true">
        {items.map((a) => {
          const x = a.side === 'left' ? EDGE + column : width - EDGE - column;
          return (
            <g key={a.id} className="stroke-foreground/45" fill="none">
              <path d={`M${x} ${a.labelY}H${a.side === 'left' ? x + 14 : x - 14}L${a.x} ${a.y}`} strokeWidth="1" />
              <circle cx={a.x} cy={a.y} r="2.5" className="fill-background stroke-primary" strokeWidth="1.5" />
            </g>
          );
        })}
      </svg>
      {items.map((a) => (
        <button
          key={a.id} type="button" onClick={() => onSelect(a.id)} title={a.name}
          className={`pointer-events-auto absolute truncate text-[13px] leading-[26px] text-foreground/90 hover:text-primary focus-visible:text-primary ${a.side === 'left' ? 'text-right' : 'text-left'}`}
          style={{ top: a.labelY - 13, width: column - 8, [a.side]: EDGE }}
        >
          {a.name}
        </button>
      ))}
    </div>
  );
}
