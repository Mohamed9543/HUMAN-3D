import { CONTENT } from '@/data/content';
import { quizById } from '@/data/quizzes';
import { SYSTEMS } from '@/data/systems';
import { TOURS, tourById } from '@/data/tours';
import { exploreLink } from '@/lib/catalog';

/** Calendar day in the reader's own time zone, as YYYY-MM-DD. */
export function dayOf(time = Date.now()) {
  const d = new Date(time);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

/** Days in a row up to today. A streak is not lost until a whole day has been missed. */
export function streakOf(days, now = Date.now()) {
  const had = new Set(days);
  const today = new Date(now);
  const back = (n) => dayOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() - n, 12));
  let n = had.has(back(0)) ? 0 : 1;
  const start = n;
  while (had.has(back(n))) n++;
  return n - start;
}

/** Opened principal structures of each system. Either side of a pair counts, because both share one entry. */
export function systemProgress(catalog, explored) {
  const keys = new Set(Object.keys(explored).map((id) => catalog.get(id)?.contentKey).filter(Boolean));
  return SYSTEMS.map((system) => {
    const units = system.key.map((k) => catalog.resolve(k)).map((unit) => ({ unit, opened: keys.has(unit.contentKey) }));
    return { system, units, done: units.filter((u) => u.opened).length, total: units.length };
  });
}

/** One structure for each written entry, of one system or of all. Those shared with another system come last. */
export function cardsOf(catalog, systemId) {
  const units = Object.keys(CONTENT).map((k) => catalog.resolve(k));
  return systemId ? [...units.filter((u) => u.system === systemId), ...units.filter((u) => u.also.includes(systemId))] : units;
}

/** Up to ten cards: first those to see again, then new ones, then those already known. Each group keeps the order of the entries. */
export function deckOf(catalog, systemId, marks, size = 10) {
  const rank = (u) => ({ false: 0, true: 2 })[marks[u.contentKey]] ?? 1;
  return cardsOf(catalog, systemId).sort((a, b) => rank(a) - rank(b)).slice(0, size);
}

/** The best finished attempt at a quiz, or null. */
export function bestOf(attempts, quizId) {
  return attempts.filter((a) => a.quiz === quizId).reduce((best, a) => (!best || a.score / a.total > best.score / best.total ? a : best), null);
}

/** The tour to offer next: one that was started, else the first that is not finished, else the first. */
export function nextTour(tours) {
  return TOURS.find((t) => tours[t.id] && !tours[t.id].done) ?? TOURS.find((t) => !tours[t.id]) ?? TOURS[0];
}

/** Where a tour link should open: at the stop it was left on, or at the start once it is finished. */
export function tourLink(tour, progress) {
  return `/explore?tour=${tour.id}&stop=${progress && !progress.done ? progress.step + 1 : 1}`;
}

/** Everything that was done, newest first. Built from the saved records, so it cannot disagree with them. */
export function recentOf(catalog, { explored, bookmarks, tours, attempts }, limit = 8) {
  return [
    ...Object.entries(explored).map(([id, at]) => ({ at, name: catalog.get(id)?.name, verb: 'Opened', to: exploreLink(id) })),
    ...bookmarks.map(({ id, at }) => ({ at, name: catalog.get(id)?.name, verb: 'Bookmarked', to: exploreLink(id) })),
    ...Object.entries(tours).filter(([, t]) => t.done).map(([id, t]) => ({ at: t.done, name: tourById[id]?.title, verb: 'Finished the tour', to: `/explore?tour=${id}` })),
    ...attempts.map((a) => ({ at: a.at, name: quizById[a.quiz]?.title, verb: `Scored ${a.score} of ${a.total} in`, to: `/learn/quiz/${a.quiz}` })),
  ].filter((e) => e.name).sort((a, b) => b.at - a.at).slice(0, limit);
}

export function whenOf(at, now = Date.now()) {
  if (dayOf(at) === dayOf(now)) return 'Today';
  const d = new Date(now);
  if (dayOf(at) === dayOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12))) return 'Yesterday';
  return new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' }).format(at);
}
