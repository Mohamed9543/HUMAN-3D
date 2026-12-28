import { dayOf } from './study';

export const EMPTY = {
  explored: {}, // unit id -> time it was last opened
  bookmarks: [], // { id, at }, newest first
  tours: {}, // tour id -> { step, done: time | null }
  attempts: [], // { quiz, score, total, at, answers? }, newest first
  cards: {}, // content key -> true when known, false when it needs another look
  days: [], // days with any activity, for the streak
};

const CHANGE = {
  visit: (s, { id, at }) => ({ explored: { ...s.explored, [id]: Math.max(at, s.explored[id] ?? 0) } }),
  bookmark: (s, { id, on, at }) => ({ bookmarks: [...(on ? [{ id, at }] : []), ...s.bookmarks.filter((b) => b.id !== id)] }),
  tour: (s, { id, step, done }) => ({ tours: { ...s.tours, [id]: { step, done: done ?? s.tours[id]?.done ?? null } } }),
  quiz: (s, { id, score, total, at, answers }) => ({ attempts: [{ quiz: id, score, total, at, ...(answers && { answers }) }, ...s.attempts].slice(0, 200) }),
  card: (s, { id, known }) => ({ cards: { ...s.cards, [id]: known } }),
  day: () => ({}),
};

/** The records after one operation. The server applies the same operations, see server/src/modules/progress.js. */
export function applyOp(state, op) {
  if (op.type === 'clear') return EMPTY;
  return { ...state, ...CHANGE[op.type](state, op), days: state.days.includes(op.day) ? state.days : [...state.days, op.day] };
}

/** Operations that build the given records from nothing, to add what was done without an account to an account. */
export function opsFrom({ explored, bookmarks, tours, attempts, cards, days }, now = Date.now()) {
  // When a tour or a card was used is not recorded. The last active day is, and it is in the list already.
  const undated = { at: now, day: days.at(-1) ?? dayOf(now) };
  return [
    ...Object.entries(explored).map(([id, at]) => ({ type: 'visit', id, at, day: dayOf(at) })),
    ...bookmarks.toReversed().map(({ id, at }) => ({ type: 'bookmark', id, on: true, at, day: dayOf(at) })),
    ...Object.entries(tours).map(([id, { step, done }]) => ({ type: 'tour', id, step, done, ...undated })),
    ...Object.entries(cards).map(([id, known]) => ({ type: 'card', id, known, ...undated })),
    ...attempts.toReversed().map(({ quiz, ...a }) => ({ type: 'quiz', id: quiz, ...a, day: dayOf(a.at) })),
    ...days.map((day) => ({ type: 'day', day })),
  ];
}
