import { CONTENT } from '@/data/content';
import { MIXED, quizOf, QUIZZES } from '@/data/quizzes';
import { SYSTEMS } from '@/data/systems';
import { TOURS } from '@/data/tours';
import { buildQuiz, plainName, questionOf, scoreOf } from '@/lib/quiz';
import { bestOf, cardsOf, dayOf, deckOf, nextTour, recentOf, streakOf, systemProgress, tourLink, whenOf } from '@/lib/study';
import { useAtlas } from '@/store/useAtlas';
import { useStudy } from '@/store/useStudy';
import { catalog } from '../catalog';

const study = () => useStudy.getState();
beforeEach(() => { study().clear(); useAtlas.getState().reset(); useAtlas.getState().endTour(); });

describe.each(QUIZZES.flatMap((quiz) => quiz.questions.map((q) => [quiz.id, `${q.kind} ${q.key}`, q])))('%s: %s', (_, __, q) => {
  test('has four different options, one right answer from the entry, and does not give it away', () => {
    const { unit, options, answer, prompt, detail = '', hint = '' } = questionOf(catalog, q);
    expect(unit?.content).toBeTruthy();
    expect(new Set(options.map((o) => o.label)).size).toBe(4);
    expect(options.filter((o) => o.id === answer)).toHaveLength(1);
    if (q.kind === 'system') {
      expect([unit.system, ...unit.also].filter((id) => q.others.includes(id))).toEqual([]);
      return;
    }
    const others = q.others.map((k) => catalog.resolve(k));
    expect(others.every((u) => u?.content && u.contentKey !== unit.contentKey)).toBe(true);
    if (q.kind === 'function') {
      expect(unit.content.functions[q.fn]).toMatch(/^[A-Z][a-z]+( [a-z]+)?s /);
      expect(others.some((u) => u.content.functions.includes(unit.content.functions[q.fn]))).toBe(false);
    }
    if (q.kind === 'model') expect(unit.available).toBe(true);
    for (const name of [plainName(unit), unit.content.common]) expect(`${prompt} ${detail} ${hint}`.toLowerCase()).not.toContain(name.toLowerCase());
  });
});

test('every system has a quiz, and questions are not repeated', () => {
  for (const s of SYSTEMS) expect(quizOf(s.id), s.id).toBeTruthy();
  const ids = QUIZZES.flatMap((quiz) => quiz.questions.map((q) => questionOf(catalog, q).id));
  expect(new Set(ids).size).toBe(ids.length);
});

test('a quiz is shuffled, can do without models, and is scored', () => {
  const quiz = buildQuiz(catalog, 'skeletal', { random: () => 0 });
  expect(quiz).toHaveLength(QUIZZES.find((q) => q.id === 'skeletal').questions.length);
  expect(quiz.every((q) => q.options.some((o) => o.id === q.answer))).toBe(true);
  expect(buildQuiz(catalog, 'skeletal', { models: false }).some((q) => q.kind === 'model')).toBe(false);
  expect(buildQuiz(catalog, 'mixed')).toHaveLength(MIXED.size);
  expect(scoreOf(quiz, quiz.map((q) => q.answer))).toBe(quiz.length);
  expect(scoreOf(quiz, quiz.map((q, i) => (i ? q.answer : 'wrong')))).toBe(quiz.length - 1);
  expect(scoreOf(quiz, [])).toBe(0);
});

test.each(TOURS.map((t) => [t.id, t]))('the %s tour visits different structures that have a model, and shows each one', (id, tour) => {
  const units = tour.stops.map((s) => catalog.resolve(s.key));
  expect(new Set(units).size).toBe(tour.stops.length);
  tour.stops.forEach((stop, i) => {
    expect(units[i]?.available, stop.key).toBe(true);
    expect(CONTENT[units[i].contentKey], stop.key).toBeTruthy();
    useAtlas.getState().goToStop(catalog, id, i);
    const s = useAtlas.getState();
    expect(s.selected).toBe(units[i].id);
    expect(s.view).toMatchObject({ type: 'focus', id: units[i].id });
    // The tour stays in its own system: no stop may switch on a second one.
    expect(Object.keys(s.systems).filter((k) => s.systems[k] === 'solid'), stop.key).toEqual([tour.system]);
  });
  useAtlas.getState().goToStop(catalog, id, tour.stops.length);
  expect(useAtlas.getState().selected).toBeNull();
});

test('a streak counts days in a row and survives until a day is missed', () => {
  const at = (d) => new Date(2026, 2, d, 9).getTime(); // spans a daylight saving change in many places
  const days = [27, 28, 29, 30].map((d) => dayOf(at(d)));
  expect(streakOf(days, at(30))).toBe(4);
  expect(streakOf(days, at(31))).toBe(4);
  expect(streakOf(days, new Date(2026, 3, 1, 9).getTime())).toBe(0);
  expect(streakOf([days[0], days[2], days[3]], at(30))).toBe(2);
  expect(streakOf([], at(30))).toBe(0);
  expect(whenOf(at(30), at(30))).toBe('Today');
  expect(whenOf(at(29), at(30))).toBe('Yesterday');
});

test('opening the principal structures completes a system, and either side counts', () => {
  const urinary = () => systemProgress(catalog, study().explored).find((p) => p.system.id === 'urinary');
  expect(urinary()).toMatchObject({ done: 0, total: 4 });
  study().visit(catalog.resolve('kidney', 'Left').id);
  expect(urinary().done).toBe(1);
  for (const k of ['ureter', 'urinary bladder', 'urethra']) study().visit(catalog.resolve(k).id);
  expect(urinary().done).toBe(4);
});

test('bookmarks toggle, quizzes keep their history, and recent activity follows', () => {
  study().toggleBookmark('heart');
  study().toggleBookmark('stomach');
  study().toggleBookmark('heart');
  expect(study().bookmarks.map((b) => b.id)).toEqual(['stomach']);
  study().finishQuiz('digestive', 3, 8);
  study().finishQuiz('digestive', 7, 8);
  study().finishQuiz('digestive', 5, 8);
  expect(bestOf(study().attempts, 'digestive').score).toBe(7);
  expect(bestOf(study().attempts, 'nervous')).toBeNull();
  expect(recentOf(catalog, study()).map((e) => e.name)).toContain('Digestion');
  expect(study().days).toEqual([dayOf()]);
});

test('a tour resumes where it was left, and starts again once finished', () => {
  expect(nextTour({}).id).toBe(TOURS[0].id);
  study().reachStop('respiratory', 3);
  expect(nextTour(study().tours).id).toBe('respiratory');
  const tour = TOURS.find((t) => t.id === 'respiratory');
  expect(tourLink(tour, study().tours.respiratory)).toBe('/explore?tour=respiratory&stop=4');
  study().finishTour('respiratory');
  expect(tourLink(tour, study().tours.respiratory)).toBe('/explore?tour=respiratory&stop=1');
  study().reachStop('respiratory', 1);
  expect(study().tours.respiratory.done).toBeTruthy();
});

describe('saving in the browser', () => {
  const KEY = 'human3d-study';
  test('progress is written, read back, and picked up from another tab', async () => {
    study().toggleBookmark('heart');
    const saved = localStorage.getItem(KEY);
    study().clear();
    expect(JSON.parse(localStorage.getItem(KEY)).state.bookmarks).toEqual([]);
    localStorage.setItem(KEY, saved);
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    expect(study().bookmarks.map((b) => b.id)).toEqual(['heart']);
  });

  test.each([['not json', '{oops'], ['wrong shapes', JSON.stringify({ version: 1, state: { bookmarks: 'x', explored: [1], tours: { a: 1 }, attempts: [{ quiz: 'skeletal', score: 99, total: 8, at: 1 }, null], days: null } })]])('damaged data (%s) is ignored', async (_, text) => {
    localStorage.setItem(KEY, text);
    await useStudy.persist.rehydrate();
    expect(study()).toMatchObject({ bookmarks: [], explored: {}, tours: {}, attempts: [], days: [] });
    study().visit('heart');
    expect(Object.keys(study().explored)).toEqual(['heart']);
  });

  test('a full storage does not break the action', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    expect(() => study().toggleBookmark('heart')).not.toThrow();
    expect(study().bookmarks).toHaveLength(1);
    spy.mockRestore();
  });
});

test('a deck starts with the cards to see again, then new ones, then known ones', () => {
  const all = cardsOf(catalog, 'digestive');
  expect(all.every((u) => u.content)).toBe(true);
  const [a, b, c] = all.map((u) => u.contentKey);
  const deck = deckOf(catalog, 'digestive', { [a]: true, [c]: false }).map((u) => u.contentKey);
  expect(deck).toHaveLength(10);
  expect(deck.slice(0, 2)).toEqual([c, b]);
  expect(deckOf(catalog, 'digestive', { [a]: true }, 99).at(-1).contentKey).toBe(a);
  for (const s of SYSTEMS) expect(deckOf(catalog, s.id, {}).length, s.id).toBeGreaterThan(0);
  expect(cardsOf(catalog, 'nervous')[0].system).toBe('nervous');
});
