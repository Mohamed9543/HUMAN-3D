import { create } from 'zustand';
import { LAYERS, SYSTEMS } from '@/data/systems';
import { tourById } from '@/data/tours';
import { layerOf } from '@/lib/catalog';
import { homeOf, middleOf } from '@/lib/section';

export const allSystems = (mode) => Object.fromEntries(SYSTEMS.map((s) => [s.id, mode]));
const START = { ...allSystems('hidden'), skeletal: 'solid', muscular: 'solid' };
const scene = () => ({ systems: START, activeSystem: null, selected: null, hidden: new Set(), isolated: null, xray: false, hovered: null });

/** One system solid, inside a translucent skeleton and skin. */
const only = (id) => ({ ...allSystems('hidden'), integumentary: 'ghost', skeletal: 'ghost', [id]: 'solid' });

/** Looks at the cut: at the chosen structure when there is one, otherwise at the whole body. */
const facing = (s, catalog) => {
  const id = s.isolated ?? s.selected;
  return { ...(catalog.get(id)?.bbox ? { type: 'focus', id } : { type: 'section' }), n: s.view.n + 1 };
};

/** Viewer state. Actions that need anatomy lookups receive the catalog, so the store itself stays free of loading logic. */
export const useAtlas = create((set, get) => ({
  ...scene(),
  section: null, // { plane, at, flip }
  tour: null, // { id, step }. The step after the last stop is the end of the tour
  tool: 'rotate',
  labels: false,
  packs: {}, // system -> 'loading' | 'ready' | 'error'
  retry: 0,
  // The camera listens to this. `n` makes repeated requests for the same view count as new ones.
  view: { type: 'preset', id: 'front', n: 0 },

  setTool: (tool) => set({ tool }),
  setPack: (id, status) => set((s) => ({ packs: { ...s.packs, [id]: status } })),
  retryPacks: () => set((s) => ({ retry: s.retry + 1, packs: Object.fromEntries(Object.entries(s.packs).filter(([, v]) => v !== 'error')) })),
  hover: (hovered) => get().hovered !== hovered && set({ hovered }),
  toggleLabels: () => set((s) => ({ labels: !s.labels })),
  toggleXray: () => set((s) => ({ xray: !s.xray })),
  look: (view) => set((s) => ({ view: { ...view, n: s.view.n + 1 } })),

  select: (id) => set({ selected: id }),
  /** First click selects the organ, a second click on the same organ selects the part under the pointer. */
  pick: (catalog, index) => {
    if (index == null) return set({ selected: null });
    const organ = catalog.organAt(index);
    const { selected, isolated } = get();
    const inside = organ && (selected === organ.id || catalog.get(selected)?.parts.some((p) => organ.parts.includes(p)) || isolated === organ.id);
    set({ selected: organ && !inside ? organ.id : catalog.unitAt(index).id });
  },

  /** Selects a unit, makes sure it can be seen, and moves the camera to it. */
  locate: (catalog, id) => {
    const unit = catalog.get(id);
    if (!unit) return;
    if (!unit.available) return set({ selected: id });
    const s = get();
    const hidden = new Set([...s.hidden].filter((i) => !unit.parts.includes(i)));
    // Something solid in a more superficial layer would hide the structure, so only its own system stays.
    const covered = Object.entries(s.systems).some(([k, mode]) => mode === 'solid' && layerOf(k) >= 0 && layerOf(k) < layerOf(unit.system));
    // The diaphragm also belongs to the respiratory system, so it can be shown there without every other muscle.
    const shown = [unit.system, ...unit.also].some((k) => s.systems[k] === 'solid');
    set({
      ...(covered ? { systems: only(unit.system), activeSystem: unit.system } : { systems: shown ? s.systems : { ...s.systems, [unit.system]: 'solid' } }),
      hidden, selected: id,
      isolated: s.isolated && !catalog.get(s.isolated).parts.some((p) => unit.parts.includes(p)) ? null : s.isolated,
      // With a section open, the plane moves through the structure to expose it, so nothing needs to fade.
      section: s.section && { ...s.section, at: middleOf(s.section.plane, unit.bbox) },
      xray: !s.section && catalog.isBuried(unit), view: { type: 'focus', id, n: s.view.n + 1 },
    });
  },

  setSystem: (id, mode) => set((s) => ({ systems: { ...s.systems, [id]: mode }, isolated: null })),
  focusSystem: (id) => set((s) => ({
    ...scene(),
    systems: only(id),
    activeSystem: id,
    view: { type: s.section ? 'section' : 'preset', id: 'front', n: s.view.n + 1 },
  })),
  /** Moves to a stop of a guided tour: its system alone, with the camera on the structure. After the last stop it shows the whole system. */
  goToStop: (catalog, id, step) => {
    const { system, stops } = tourById[id];
    set((s) => ({ ...scene(), section: null, systems: only(system), activeSystem: system, tour: { id, step }, view: { type: 'preset', id: 'front', n: s.view.n + 1 } }));
    if (stops[step]) get().locate(catalog, catalog.resolve(stops[step].key).id);
  },
  endTour: () => set({ tour: null }),
  clearSystem: () => set({ activeSystem: null }),
  /** Removes every layer above the chosen one. */
  peelTo: (layerId) => set((s) => {
    const at = LAYERS.findIndex((l) => l.id === layerId);
    const systems = allSystems('hidden');
    // Skin covers everything, so nothing beneath it needs to load.
    LAYERS.forEach((l, i) => { if (i === at || (at > 0 && i > at)) for (const id of l.systems) systems[id] = 'solid'; });
    return { ...scene(), systems, view: s.view };
  }),

  isolate: (id) => set((s) => (s.isolated || !id ? { isolated: null } : { isolated: id, xray: false, view: { type: 'focus', id, n: s.view.n + 1 } })),
  hide: (catalog, id) => set((s) => ({
    hidden: new Set([...s.hidden, ...catalog.get(id).parts]),
    selected: s.selected === id ? null : s.selected,
    isolated: s.isolated === id ? null : s.isolated,
  })),
  show: (catalog, id) => set((s) => ({ hidden: new Set([...s.hidden].filter((i) => !catalog.get(id).parts.includes(i))) })),
  /** Every system at once: the fullest picture for a section. */
  showEverySystem: () => set({ systems: allSystems('solid'), hidden: new Set(), isolated: null, xray: false }),

  /** Opens a section, or changes its plane. It passes through the selected structure when there is one. */
  cut: (catalog, plane) => set((s) => {
    const unit = catalog.get(s.isolated ?? s.selected);
    return {
      section: { plane, at: unit?.bbox ? middleOf(plane, unit.bbox) : homeOf(plane, catalog.bounds), flip: false },
      xray: false, view: facing(s, catalog),
    };
  }),
  moveCut: (at) => set((s) => ({ section: { ...s.section, at } })),
  flipCut: (catalog) => set((s) => ({ section: { ...s.section, flip: !s.section.flip }, view: facing(s, catalog) })),
  closeCut: () => set((s) => ({ section: null, view: s.view.type === 'section' ? { type: 'free', n: s.view.n } : s.view })),
  showAll: () => set({ hidden: new Set(), isolated: null }),
  reset: () => set((s) => ({ ...scene(), section: null, labels: false, tool: 'rotate', view: { type: 'preset', id: 'front', n: s.view.n + 1 } })),
}));

/** Which layer preset matches the current visibility, if any. */
export function activeLayer(systems) {
  return LAYERS.find((l, at) => SYSTEMS.every(({ id }) => {
    const i = layerOf(id);
    if (i < 0) return true;
    return (systems[id] === 'solid') === (i === at || (at > 0 && i > at)) && systems[id] !== 'ghost';
  }))?.id ?? null;
}
