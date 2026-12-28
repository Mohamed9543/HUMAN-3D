import { Router } from 'express';
import { z } from 'zod';
import { HttpError, notFound, parse } from '../lib/http.js';
import { signedIn } from '../lib/session.js';
import { LearningTour, Quiz, QuizQuestion } from '../models/content.js';
import { present } from './anatomy.js';
import { applyOps, mark, today } from './progress.js';

const Slug = z.string().regex(/^[\w-]{1,80}$/);

export function learningRoutes() {
  const router = Router();

  router.get('/tours', async (req, res) => res.json({ items: (await LearningTour.find().sort('order').lean()).map(present) }));
  router.get('/tours/:id', async (req, res) => {
    const tour = await LearningTour.findById(parse(Slug, req.params.id)).lean();
    if (!tour) throw notFound('This tour');
    res.json(present(tour));
  });

  router.get('/quizzes', async (req, res) => res.json({ items: (await Quiz.find().sort('order').lean()).map(present) }));
  router.get('/quizzes/:id', async (req, res) => {
    const quiz = await Quiz.findById(parse(Slug, req.params.id)).lean();
    if (!quiz) throw notFound('This quiz');
    // For practice, not for exams: `answer` is left out, but question ids and the app's own code still reveal it.
    const questions = await QuizQuestion.aggregate([
      { $match: quiz.mixed ? {} : { quiz: quiz._id } }, { $sample: { size: quiz.size } }, { $project: { kind: 1, prompt: 1, detail: 1, options: 1, structure: { $cond: [{ $eq: ['$kind', 'model'] }, '$structure', '$$REMOVE'] } } },
    ]);
    // The right option is stored first, so the options are put in another order.
    res.json({ ...present(quiz), questions: questions.map((q) => ({ ...present(q), options: q.options.toSorted((a, b) => a.label.localeCompare(b.label)) })) });
  });

  router.post('/quizzes/:id/submit', signedIn, async (req, res) => {
    const id = parse(Slug, req.params.id);
    const { answers } = parse(z.strictObject({ answers: z.record(z.string().max(120), z.string().max(80)) }), req.body);
    if (!await Quiz.exists({ _id: id })) throw notFound('This quiz');
    const result = await mark(id, answers);
    if (!result) throw new HttpError(400, 'invalid_answers', 'These answers do not match the questions of this quiz.');
    const at = Date.now();
    await applyOps(req.user._id, [{ type: 'quiz', id, answers, at, day: today() }]);
    res.status(201).json({
      quiz: id, at, score: result.score, total: result.total,
      answers: result.questions.map((q) => ({ question: q._id, given: answers[q._id], answer: q.answer, right: answers[q._id] === q.answer })),
    });
  });

  return router;
}
