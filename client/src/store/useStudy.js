import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { dayOf } from '@/lib/study';
import { applyOp, EMPTY, opsFrom } from '@/lib/study-ops';

const KEY = 'human3d-study';

/** False when the browser blocks storage, as some private modes do. Progress then lasts until the page is closed. */
export const canSave = (() => {
  try { localStorage.setItem(`${KEY}-test`, '1'); localStorage.removeItem(`${KEY}-test`); return true; } catch { return false; }
})();
// A full or blocked storage must not break the action that triggered the save.
const storage = {
  getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* reported through canSave */ } },
  removeItem: (k) => { try { localStorage.removeItem(k); } catch { /* same */ } },
};

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/** Saved data can be edited or damaged outside the app, so only records of the expected shape are taken. */
function clean(saved) {
  if (!isObject(saved)) return {};
  const object = (v, ok) => (isObject(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => ok(x))) : {});
  const list = (v, ok) => (Array.isArray(v) ? v.filter(ok) : []);
  return {
    explored: object(saved.explored, Number.isFinite),
    bookmarks: list(saved.bookmarks, (b) => typeof b?.id === 'string' && Number.isFinite(b.at)),
    tours: object(saved.tours, (t) => Number.isInteger(t?.step) && t.step >= 0 && (t.done === null || Number.isFinite(t.done))),
    attempts: list(saved.attempts, (a) => typeof a?.quiz === 'string' && Number.isInteger(a.score) && a.total > 0 && a.score >= 0 && a.score <= a.total && Number.isFinite(a.at)),
    cards: object(saved.cards, (c) => typeof c === 'boolean'),
    days: list(saved.days, (d) => typeof d === 'string'),
    owner: typeof saved.owner === 'string' ? saved.owner : null,
    outbox: list(saved.outbox, (o) => typeof o?.type === 'string' && typeof o.key === 'string'),
  };
}

const withKey = (op) => ({ ...op, key: `${Date.now()}-${Math.random()}` });

/**
 * What the reader has done. The browser's copy is always complete, so everything works without a connection.
 * With an account, each change also waits in `outbox` until the server has it. See lib/sync.js.
 */
export const useStudy = create(persist((set, get) => {
  /** Every action counts as activity today. */
  const act = (op) => {
    const at = Date.now();
    const full = { at, day: dayOf(at), ...op };
    set((s) => ({ ...applyOp(s, full), outbox: s.owner ? [...s.outbox, withKey(full)] : [] }));
  };
  return {
    ...EMPTY,
    owner: null, // account these records belong to, or null
    outbox: [],
    visit: (id) => act({ type: 'visit', id }),
    toggleBookmark: (id) => act({ type: 'bookmark', id, on: !get().bookmarks.some((b) => b.id === id) }),
    reachStop: (id, step) => act({ type: 'tour', id, step, done: null }),
    finishTour: (id) => act({ type: 'tour', id, step: 0, done: Date.now() }),
    /** `answers` maps question ids to option ids, so the server can mark the attempt itself. */
    finishQuiz: (id, score, total, answers) => act({ type: 'quiz', id, score, total, answers }),
    markCard: (id, known) => act({ type: 'card', id, known }),
    clear: () => act({ type: 'clear' }),

    /** Records made without an account join the account. Those of another account are left out: they are on the server. */
    claim: (owner) => set((s) => {
      if (s.owner === owner) return s;
      return s.owner ? { ...EMPTY, owner, outbox: [] } : { owner, outbox: opsFrom(s).map(withKey) };
    }),
    /** Takes the server's records, then repeats what was done here while they were on their way. */
    settle: (owner, sent, records) => set((s) => {
      if (s.owner !== owner) return s;
      const keys = new Set(sent.map((o) => o.key));
      const outbox = s.outbox.filter((o) => !keys.has(o.key));
      return { ...outbox.reduce(applyOp, { ...clean(records), owner }), owner, outbox };
    }),
    /** Removes the account's records from this browser. */
    release: () => set({ ...EMPTY, owner: null, outbox: [] }),
  };
}, {
  name: KEY, version: 1, storage: createJSONStorage(() => storage),
  partialize: (s) => Object.fromEntries([...Object.keys(EMPTY), 'owner', 'outbox'].map((k) => [k, s[k]])),
  merge: (saved, current) => ({ ...current, ...clean(saved) }),
}));

// Another tab wrote: take its version, so the next save here does not undo it.
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY) useStudy.persist.rehydrate(); });
