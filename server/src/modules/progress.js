import { z } from 'zod';
import { AnatomicalStructure, LearningTour, Quiz, QuizQuestion } from '../models/content.js';
import { Bookmark, QuizAttempt, UserProgress } from '../models/account.js';

const DAY = 24 * 60 * 60 * 1000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Accepts a clock that is a little ahead, but no date from before the app or far in the future. */
const plausible = (at) => at >= Date.UTC(2026, 0, 1) && at <= Date.now() + DAY;
const At = z.number().int().refine(plausible, 'is not a plausible time');
const Day = z.string().regex(DATE).refine((d) => plausible(Date.parse(d)), 'is not a plausible day');
const Id = z.string().regex(/^[\w-]{1,80}$/);
const common = { at: At, day: Day };

/** One thing the reader did. The browser keeps a list of these until the server has confirmed them. */
const Op = z.discriminatedUnion('type', [
  z.object({ type: z.literal('visit'), id: Id, ...common }),
  z.object({ type: z.literal('bookmark'), id: Id, on: z.boolean(), ...common }),
  z.object({ type: z.literal('tour'), id: Id, step: z.number().int().min(0).max(100), done: At.nullable(), ...common }),
  z.object({ type: z.literal('card'), id: z.string().regex(/^[^.$]{1,80}$/), known: z.boolean(), ...common }),
  z.object({
    type: z.literal('quiz'), id: Id, ...common,
    answers: z.record(z.string().max(120), z.string().max(80)).refine((a) => Object.keys(a).length <= 50).optional(),
    score: z.number().int().min(0).optional(), total: z.number().int().min(1).max(50).optional(),
  }),
  z.object({ type: z.literal('day'), day: Day }),
  z.object({ type: z.literal('clear') }),
]);

/** Marks answers against the stored questions. Null when they do not form a valid attempt at this quiz. */
export async function mark(quizId, answers) {
  const ids = Object.keys(answers);
  const quiz = await Quiz.findById(quizId).lean();
  if (!quiz || !ids.length || ids.length > quiz.size) return null;
  const questions = await QuizQuestion.find({ _id: { $in: ids }, ...(!quiz.mixed && { quiz: quizId }) }).lean();
  if (questions.length !== ids.length || questions.some((q) => !q.options.some((o) => o.id === answers[q._id]))) return null;
  const marked = questions.map((q) => ({ question: q._id, option: answers[q._id], right: answers[q._id] === q.answer }));
  return { answers: marked, score: marked.filter((m) => m.right).length, total: marked.length, questions };
}

/** Quiz results kept for each reader. Without an end, one account could fill the database. */
export const MAX_ATTEMPTS = 1000;

const knownIds = async (model, field, values) => new Set(values.length ? await model.distinct(field, { [field]: { $in: values } }) : []);
const attemptFilter = (user, op) => ({ user, quiz: op.id, at: op.at });

/**
 * Applies the operations in order. Applying the same list twice gives the same result, so the browser can safely
 * send it again when it never got the answer. An operation that is not valid is left out, never the whole list.
 */
export async function applyOps(user, raw) {
  let ops = raw.map((o) => Op.safeParse(o)).filter((r) => r.success).map((r) => r.data);
  const cleared = ops.findLastIndex((o) => o.type === 'clear');
  if (cleared >= 0) {
    await clearProgress(user);
    ops = ops.slice(cleared + 1);
  }
  const of = (...types) => ops.filter((o) => types.includes(o.type));
  const [structures, tours, cards] = await Promise.all([
    knownIds(AnatomicalStructure, '_id', of('visit', 'bookmark').map((o) => o.id)),
    knownIds(LearningTour, '_id', of('tour').map((o) => o.id)),
    knownIds(AnatomicalStructure, 'contentKey', of('card').map((o) => o.id)),
  ]);

  const max = {};
  const set = {};
  const days = new Set();
  const bookmarks = [];
  const attempts = [];
  for (const op of ops) {
    if (op.type === 'visit' && structures.has(op.id)) max[`explored.${op.id}`] = Math.max(op.at, max[`explored.${op.id}`] ?? 0);
    else if (op.type === 'bookmark' && structures.has(op.id)) {
      const filter = { user, structure: op.id };
      bookmarks.push(op.on ? { updateOne: { filter, update: { $setOnInsert: { at: op.at } }, upsert: true } } : { deleteOne: { filter } });
    } else if (op.type === 'tour' && tours.has(op.id)) {
      set[`tours.${op.id}.step`] = op.step;
      if (op.done) max[`tours.${op.id}.done`] = Math.max(op.done, max[`tours.${op.id}.done`] ?? 0);
    } else if (op.type === 'card' && cards.has(op.id)) set[`cards.${op.id}`] = op.known;
    else if (op.type === 'quiz') {
      const result = op.answers ? await mark(op.id, op.answers)
        : op.score <= op.total && await Quiz.exists({ _id: op.id }) ? { score: op.score, total: op.total, answers: [] } : null;
      if (!result) continue;
      const { score, total, answers } = result;
      attempts.push({ updateOne: { filter: attemptFilter(user, op), update: { $setOnInsert: { score, total, answers } }, upsert: true } });
    } else if (op.type !== 'day') continue;
    days.add(op.day);
  }

  if (days.size) {
    await UserProgress.updateOne({ _id: user }, {
      ...(Object.keys(max).length && { $max: max }), ...(Object.keys(set).length && { $set: set }), $addToSet: { days: { $each: [...days] } },
    }, { upsert: true });
  }
  await Promise.all([bookmarks.length && Bookmark.bulkWrite(bookmarks), attempts.length && QuizAttempt.bulkWrite(attempts)]);
  if (attempts.length) {
    const extra = await QuizAttempt.find({ user }).sort({ at: -1, _id: -1 }).skip(MAX_ATTEMPTS).select('_id').lean();
    if (extra.length) await QuizAttempt.deleteMany({ _id: { $in: extra.map((a) => a._id) } });
  }
}

export async function clearProgress(user) {
  await Promise.all([UserProgress.deleteOne({ _id: user }), Bookmark.deleteMany({ user }), QuizAttempt.deleteMany({ user })]);
}

/** Everything the reader has done, in the shape the browser keeps it. */
export async function readProgress(user) {
  const [progress, bookmarks, attempts] = await Promise.all([
    UserProgress.findById(user).lean(),
    Bookmark.find({ user }).sort({ at: -1 }).lean(),
    QuizAttempt.find({ user }).sort({ at: -1 }).limit(200).select('quiz score total at').lean(),
  ]);
  return {
    explored: progress?.explored ?? {},
    bookmarks: bookmarks.map((b) => ({ id: b.structure, at: b.at })),
    tours: Object.fromEntries(Object.entries(progress?.tours ?? {}).map(([id, t]) => [id, { step: t.step ?? 0, done: t.done ?? null }])),
    attempts: attempts.map(({ quiz, score, total, at }) => ({ quiz, score, total, at })),
    cards: progress?.cards ?? {},
    days: progress?.days ?? [],
  };
}

export const today = () => new Date().toISOString().slice(0, 10);
