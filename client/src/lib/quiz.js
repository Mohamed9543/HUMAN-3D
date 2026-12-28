import { QUIZZES, quizById } from '../data/quizzes.js';
import { systemById } from '../data/systems.js';

const lower = (s) => s[0].toLowerCase() + s.slice(1);
/** Name without its side: a question is about the femur, not the right femur. */
export const plainName = (unit) => { const n = unit.name.replace(/^(left|right) /i, ''); return n[0].toUpperCase() + n.slice(1); };

export function shuffle(list, random = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

const PROMPT = {
  function: (u, q) => ({ prompt: `Which structure ${lower(u.content.functions[q.fn])}?` }),
  location: (u) => ({ prompt: 'Which structure is found here?', detail: u.content.location }),
  model: (u) => ({ prompt: 'Which structure is this?', hint: u.content.location }),
  system: (u) => ({ prompt: `Which system does the ${lower(plainName(u))} belong to?` }),
};

/** Turns a question of data/quizzes.js into text, options and the id of the right option. */
export function questionOf(catalog, q) {
  const unit = catalog.resolve(q.key);
  const options = q.kind === 'system'
    ? [unit.system, ...q.others].map((id) => ({ id, label: systemById[id].name }))
    : [q.key, ...q.others].map((k) => ({ id: k, label: plainName(catalog.resolve(k)) }));
  return { id: `${q.kind}:${q.key}:${q.fn ?? ''}`, kind: q.kind, unit, options, answer: options[0].id, ...PROMPT[q.kind](unit, q) };
}

/** Questions and options in a new order each time. Without a 3D view, the questions that show a model are left out. */
export function buildQuiz(catalog, quizId, { random = Math.random, models = true } = {}) {
  const quiz = quizById[quizId];
  const pool = (quiz.questions ?? QUIZZES.flatMap((q) => q.questions)).filter((q) => models || q.kind !== 'model');
  return shuffle(pool, random).slice(0, quiz.size).map((q) => {
    const question = questionOf(catalog, q);
    return { ...question, options: shuffle(question.options, random) };
  });
}

export const scoreOf = (questions, answers) => questions.filter((q, i) => answers[i] === q.answer).length;
