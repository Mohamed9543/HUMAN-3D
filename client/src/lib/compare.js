import { systemById } from '@/data/systems';

/** Pairs that are often confused or studied together, for the empty page. */
export const PAIRS = [
  ['right-lung', 'left-lung'], ['small-intestine', 'large-intestine'], ['aorta', 'inferior vena cava'],
  ['biceps-brachii', 'triceps-brachii'], ['radius', 'ulna'], ['cerebellum', 'medulla oblongata'],
];

const systemsOf = (u) => [u.system, ...u.also];

/** What two units share. Everything here is read from the catalog and the entries, nothing is inferred. */
export function commonOf(catalog, a, b) {
  const related = [catalog.related(a), catalog.related(b)];
  const within = (x, y) => x.parts.length > 0 && x.parts.length < y.parts.length && x.parts.every((p) => y.parts.includes(p));
  return {
    systems: systemsOf(a).filter((id) => systemsOf(b).includes(id)).map((id) => systemById[id]),
    pair: !!a.contentKey && a.contentKey === b.contentKey && !!a.side && !!b.side && a.side !== b.side,
    part: within(a, b) ? [a, b] : within(b, a) ? [b, a] : null,
    linked: related[0].includes(b) || related[1].includes(a),
    shared: related[0].filter((u) => related[1].includes(u)),
  };
}

/** Structures worth comparing with a unit: the ones its entry links to, or its neighbours. */
export function partnersOf(catalog, unit) {
  const related = catalog.related(unit);
  return (related.length ? related : catalog.neighbours(unit)).slice(0, 6);
}
