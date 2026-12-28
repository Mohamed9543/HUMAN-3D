import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, CircleDashed, Eye, EyeOff } from 'lucide-react';
import { LAYERS, SYSTEMS } from '@/data/systems';
import { activeLayer, useAtlas } from '@/store/useAtlas';

const MODES = {
  solid: { icon: Eye, next: 'ghost', label: 'visible' },
  ghost: { icon: CircleDashed, next: 'hidden', label: 'transparent' },
  hidden: { icon: EyeOff, next: 'solid', label: 'hidden' },
};

export function SystemsPanel({ catalog }) {
  const systems = useAtlas((s) => s.systems);
  const active = useAtlas((s) => s.activeSystem);
  const { peelTo } = useAtlas.getState();
  const layer = activeLayer(systems);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-6">
      <h2 className="px-4 pt-3 pb-2 text-[13px] font-semibold text-muted-foreground">Peel to layer</h2>
      <div className="mx-3 grid grid-cols-3 gap-1" role="group" aria-label="Body layers">
        {LAYERS.map((l) => (
          <button
            key={l.id} type="button" aria-pressed={layer === l.id} onClick={() => peelTo(l.id)}
            className="rounded-md bg-panel px-1 py-1.5 text-[13px] leading-tight text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-pressed:bg-primary/15 aria-pressed:text-primary"
          >
            {l.name.replace('Internal organs', 'Organs').replace('Blood vessels', 'Vessels').replace('Nervous structures', 'Nerves')}
          </button>
        ))}
      </div>
      <h2 className="px-4 pt-5 pb-1 text-[13px] font-semibold text-muted-foreground">Systems</h2>
      <ul>
        {SYSTEMS.map((s) => <SystemRow key={s.id} catalog={catalog} system={s} mode={systems[s.id]} active={active === s.id} />)}
      </ul>
    </div>
  );
}

function SystemRow({ catalog, system, mode, active }) {
  const { focusSystem, setSystem, clearSystem } = useAtlas.getState();
  const { icon: Icon, next, label } = MODES[mode];
  return (
    <li>
      <div className={`group flex items-center pr-2 pl-3 ${active ? 'bg-panel' : 'hover:bg-panel/60'}`}>
        <button type="button" aria-expanded={active} onClick={() => (active ? clearSystem() : focusSystem(system.id))} className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left">
          <ChevronRight className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${active ? 'rotate-90' : ''}`} aria-hidden="true" />
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: system.color, opacity: mode === 'hidden' ? 0.35 : 1 }} aria-hidden="true" />
          <span className={`truncate ${mode === 'hidden' && !active ? 'text-muted-foreground' : ''}`}>{system.short}</span>
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">{catalog.countIn(system.id)}</span>
        </button>
        <button
          type="button" onClick={() => setSystem(system.id, next)} title={`${system.short}: ${label}. Click to make it ${MODES[next].label}.`}
          aria-label={`${system.name} is ${label}. Make it ${MODES[next].label}`}
          className={`ml-1 grid size-8 shrink-0 place-items-center rounded-md hover:bg-accent ${mode === 'solid' ? 'text-primary' : 'text-muted-foreground'}`}
        >
          <Icon className="size-4" aria-hidden="true" />
        </button>
      </div>
      {active && <Tree catalog={catalog} system={system.id} />}
    </li>
  );
}

function Tree({ catalog, system }) {
  const groups = useMemo(() => catalog.tree(system), [catalog, system]);
  const selected = useAtlas((s) => s.selected);
  const openFor = groups.find((g) => g.items.some((u) => u.id === selected || (u.kind === 'organ' && catalog.get(selected)?.parts.some((p) => u.parts.includes(p)))))?.name;
  return (
    <div className="border-y bg-background/50 py-1">
      {groups.map((g, i) => <Group key={g.name} catalog={catalog} group={g} initial={groups.length === 1 || i === 0} reveal={openFor === g.name ? selected : null} />)}
    </div>
  );
}

function Group({ catalog, group, initial, reveal }) {
  const [open, setOpen] = useState(initial);
  useEffect(() => { if (reveal) setOpen(true); }, [reveal]);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-1.5 py-1.5 pr-3 pl-6 text-left text-[13px] text-muted-foreground hover:text-foreground">
        <ChevronRight className={`size-3.5 shrink-0 transition-transform duration-200 ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
        <span className="truncate">{group.name}</span>
        <span className="ml-auto text-xs tabular-nums">{group.items.length}</span>
      </button>
      {open && <ul>{group.items.map((u) => <UnitRow key={u.id} catalog={catalog} unit={u} />)}</ul>}
    </div>
  );
}

function UnitRow({ catalog, unit, depth = 0 }) {
  const isSelected = useAtlas((s) => s.selected === unit.id);
  const inside = useAtlas((s) => unit.kind === 'organ' && unit.pickable && (s.selected === unit.id || (catalog.get(s.selected)?.parts ?? []).some((p) => unit.parts.includes(p))));
  const hiddenNow = useAtlas((s) => unit.parts.length > 0 && unit.parts.every((i) => s.hidden.has(i)));
  const { locate, hide, show } = useAtlas.getState();
  const ref = useRef(null);
  useEffect(() => { if (isSelected) ref.current?.scrollIntoView({ block: 'nearest' }); }, [isSelected]);
  return (
    <li>
      <div ref={ref} className={`group/unit flex items-center pr-2 ${isSelected ? 'bg-primary/12' : 'hover:bg-panel/70'}`} style={{ paddingLeft: 44 + depth * 14 }}>
        <button type="button" aria-current={isSelected || undefined} onClick={() => locate(catalog, unit.id)}
          className={`min-w-0 flex-1 truncate py-1 text-left text-sm ${isSelected ? 'text-primary' : hiddenNow || !unit.available ? 'text-muted-foreground' : ''}`} title={unit.name}>
          {unit.name}
        </button>
        {unit.available ? (
          <button type="button" onClick={() => (hiddenNow ? show(catalog, unit.id) : hide(catalog, unit.id))} aria-label={`${hiddenNow ? 'Show' : 'Hide'} ${unit.name}`}
            className={`grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground ${hiddenNow ? '' : 'opacity-0 group-hover/unit:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100'}`}>
            {hiddenNow ? <EyeOff className="size-3.5" aria-hidden="true" /> : <Eye className="size-3.5" aria-hidden="true" />}
          </button>
        ) : <span className="shrink-0 pr-1 text-xs text-muted-foreground">No model</span>}
      </div>
      {inside && <ul>{unit.parts.map((i) => <UnitRow key={i} catalog={catalog} unit={catalog.unitAt(i)} depth={depth + 1} />)}</ul>}
    </li>
  );
}
