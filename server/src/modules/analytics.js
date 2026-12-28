import { Router } from 'express';
import { allow } from '../lib/session.js';
import { QuizAttempt, User, UserProgress } from '../models/account.js';

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Totals over all accounts, without names. Only attempts marked by the server count. */
export function analyticsRoutes() {
  const router = Router();
  router.get('/overview', ...allow('SUPER_ADMIN', 'EDUCATOR'), async (req, res) => {
    const marked = { $match: { 'answers.0': { $exists: true } } };
    const [accounts, activeThisWeek, quizzes, questions] = await Promise.all([
      User.countDocuments(),
      UserProgress.countDocuments({ updatedAt: { $gt: new Date(Date.now() - WEEK) } }),
      QuizAttempt.aggregate([
        marked,
        { $group: { _id: '$quiz', attempts: { $sum: 1 }, score: { $sum: '$score' }, total: { $sum: '$total' }, readers: { $addToSet: '$user' } } },
        { $lookup: { from: 'quizzes', localField: '_id', foreignField: '_id', as: 'quiz' } },
        { $project: { _id: 0, id: '$_id', title: { $first: '$quiz.title' }, attempts: 1, readers: { $size: '$readers' }, average: { $divide: ['$score', '$total'] } } },
        { $sort: { attempts: -1, id: 1 } },
      ]),
      QuizAttempt.aggregate([
        marked,
        { $unwind: '$answers' },
        { $group: { _id: '$answers.question', asked: { $sum: 1 }, missed: { $sum: { $cond: ['$answers.right', 0, 1] } } } },
        { $match: { missed: { $gt: 0 } } },
        { $addFields: { share: { $divide: ['$missed', '$asked'] } } },
        { $sort: { share: -1, missed: -1, _id: 1 } },
        { $limit: 10 },
        { $lookup: { from: 'quizquestions', localField: '_id', foreignField: '_id', as: 'question' } },
        { $project: { _id: 0, id: '$_id', asked: 1, missed: 1, prompt: { $first: '$question.prompt' }, detail: { $first: '$question.detail' }, structure: { $first: '$question.structure' } } },
      ]),
    ]);
    res.json({ accounts, activeThisWeek, attempts: quizzes.reduce((n, q) => n + q.attempts, 0), quizzes, missed: questions });
  });
  return router;
}
