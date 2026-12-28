import { QuizQuestion } from '../src/models/content.js';
import { ActivityLog, Bookmark, QuizAttempt } from '../src/models/account.js';
import { MAX_ATTEMPTS } from '../src/modules/progress.js';
import { member, startApp, useDatabase } from './helpers.js';

useDatabase({ content: true });
const { app, agent } = startApp();
const at = Date.now() - 60_000;
const day = new Date().toISOString().slice(0, 10);
const sync = async (who, ops) => (await who.agent.post('/api/users/progress/sync').send({ user: who.id, ops }).expect(200)).body;
const answersTo = async (quiz, wrong = 0) => Object.fromEntries((await QuizQuestion.find({ quiz }).lean()).map((q, i) => [q._id, i < wrong ? q.options.find((o) => o.id !== q.answer).id : q.answer]));

describe('progress', () => {
  it('needs an account', async () => {
    for (const [method, url] of [['get', '/progress'], ['post', '/progress/sync'], ['delete', '/progress'], ['get', '/bookmarks'], ['post', '/bookmarks'], ['delete', '/bookmarks/heart'], ['patch', '/me']]) {
      await agent()[method](`/api/users${url}`).expect(401);
    }
  });

  it('keeps every kind of record and is the same on another device', async () => {
    const who = await member(app);
    const answers = await answersTo('respiratory', 2);
    const state = await sync(who, [
      { type: 'visit', id: 'heart', at, day },
      { type: 'bookmark', id: 'heart', on: true, at, day },
      { type: 'tour', id: 'digestive', step: 3, done: null, at, day },
      { type: 'card', id: 'superior vena cava', known: true, at, day },
      { type: 'quiz', id: 'respiratory', answers, at, day },
      { type: 'day', day: '2026-12-01' },
    ]);
    const total = Object.keys(answers).length;
    expect(state).toEqual({
      explored: { heart: at }, bookmarks: [{ id: 'heart', at }], tours: { digestive: { step: 3, done: null } },
      cards: { 'superior vena cava': true }, attempts: [{ quiz: 'respiratory', score: total - 2, total, at }], days: expect.arrayContaining([day, '2026-12-01']),
    });
    expect((await who.agent.get('/api/users/progress').expect(200)).body).toEqual(state);
  });

  it('gives the same result when a list is sent twice', async () => {
    const who = await member(app);
    const ops = [
      { type: 'visit', id: 'aorta', at, day }, { type: 'bookmark', id: 'aorta', on: true, at, day }, { type: 'bookmark', id: 'heart', on: true, at, day },
      { type: 'bookmark', id: 'aorta', on: false, at, day }, { type: 'quiz', id: 'cardiovascular', answers: await answersTo('cardiovascular'), at, day },
    ];
    const once = await sync(who, ops);
    expect(once.bookmarks.map((b) => b.id)).toEqual(['heart']);
    expect(await sync(who, ops)).toEqual(once);
  });

  it('keeps the latest visit and the end of a tour when an older device reports late', async () => {
    const who = await member(app);
    await sync(who, [{ type: 'visit', id: 'heart', at, day }, { type: 'tour', id: 'skeletal', step: 0, done: at, at, day }]);
    const state = await sync(who, [{ type: 'visit', id: 'heart', at: at - 5000, day }, { type: 'tour', id: 'skeletal', step: 2, done: null, at, day }]);
    expect(state.explored.heart).toBe(at);
    expect(state.tours.skeletal).toEqual({ step: 2, done: at });
  });

  it('leaves out what is not valid and keeps the rest', async () => {
    const who = await member(app);
    const answers = await answersTo('respiratory');
    const state = await sync(who, [
      null, 'text', { type: 'visit', id: 'no-such-structure', at, day }, { type: 'visit', id: '$where', at, day }, { type: 'visit', id: 'heart.x', at, day },
      { type: 'visit', id: 'heart', at: Date.now() + 1e9, day }, { type: 'card', id: '__proto__', known: true, at, day }, { type: 'tour', id: 'constructor', step: 1, done: null, at, day },
      { type: 'quiz', id: 'digestive', answers, at, day }, { type: 'quiz', id: 'respiratory', score: 9, total: 8, at, day }, { type: 'day', day: '1999-01-01' },
      { type: 'visit', id: 'aorta', at, day },
    ]);
    expect(state).toEqual({ explored: { aorta: at }, bookmarks: [], tours: {}, attempts: [], cards: {}, days: [day] });
    await who.agent.post('/api/users/progress/sync').send({ user: who.id, ops: Array(501).fill({}) }).expect(400);
  });

  it('keeps a limited number of quiz results, the newest ones', async () => {
    const who = await member(app);
    await QuizAttempt.insertMany(Array.from({ length: MAX_ATTEMPTS }, (_, i) => ({ user: who.id, quiz: 'digestive', score: 1, total: 8, at: at - 10_000 + i })));
    const state = await sync(who, [{ type: 'quiz', id: 'digestive', score: 5, total: 8, at, day }]);
    expect(state.attempts[0].at).toBe(at);
    expect(await QuizAttempt.countDocuments({ user: who.id })).toBe(MAX_ATTEMPTS);
    expect(await QuizAttempt.exists({ user: who.id, at: at - 10_000 })).toBeNull();
  });

  it('is erased by the reader, and what follows in the same list is kept', async () => {
    const who = await member(app);
    await sync(who, [{ type: 'visit', id: 'heart', at, day }, { type: 'bookmark', id: 'heart', on: true, at, day }]);
    const state = await sync(who, [{ type: 'visit', id: 'aorta', at, day }, { type: 'clear' }, { type: 'visit', id: 'left-lung', at, day }]);
    expect(state).toMatchObject({ explored: { 'left-lung': at }, bookmarks: [] });
    await who.agent.delete('/api/users/progress').expect(204);
    expect((await who.agent.get('/api/users/progress')).body.days).toEqual([]);
  });

  it('is separate for each account, and refuses a list meant for another one', async () => {
    const [a, b] = [await member(app), await member(app)];
    await sync(a, [{ type: 'visit', id: 'heart', at, day }]);
    expect((await sync(b, [])).explored).toEqual({});
    await b.agent.post('/api/users/progress/sync').send({ user: a.id, ops: [] }).expect(409);
  });

  it('goes away with the account', async () => {
    const who = await member(app);
    await sync(who, [{ type: 'bookmark', id: 'heart', on: true, at, day }, { type: 'quiz', id: 'respiratory', answers: await answersTo('respiratory'), at, day }]);
    await who.agent.delete('/api/users/me').send({ password: 'a long test password' }).expect(204);
    for (const model of [Bookmark, QuizAttempt, ActivityLog]) expect(await model.countDocuments({ user: who.id })).toBe(0);
  });
});

describe('bookmarks and quizzes over REST', () => {
  it('adds and removes a bookmark', async () => {
    const { agent: a } = await member(app);
    const first = await a.post('/api/users/bookmarks').send({ id: 'heart' }).expect(201);
    expect((await a.post('/api/users/bookmarks').send({ id: 'heart' }).expect(201)).body).toEqual(first.body);
    expect((await a.get('/api/users/bookmarks')).body.items).toHaveLength(1);
    await a.delete('/api/users/bookmarks/heart').expect(204);
    await a.delete('/api/users/bookmarks/heart').expect(404);
    await a.post('/api/users/bookmarks').send({ id: 'no-such-structure' }).expect(404);
  });

  it('marks a quiz on the server', async () => {
    const { agent: a } = await member(app);
    const answers = await answersTo('skeletal', 1);
    await agent().post('/api/learning/quizzes/skeletal/submit').send({ answers }).expect(401);
    const { body } = await a.post('/api/learning/quizzes/skeletal/submit').send({ answers }).expect(201);
    expect(body.score).toBe(body.total - 1);
    expect(body.answers.filter((x) => !x.right)).toHaveLength(1);
    await a.post('/api/learning/quizzes/skeletal/submit').send({ answers: { 'made:up:': 'x' } }).expect(400);
    await a.post('/api/learning/quizzes/skeletal/submit').send({ answers, score: 99 }).expect(400);
    expect((await a.get('/api/users/progress')).body.attempts).toHaveLength(1);
  });
});

describe('roles', () => {
  it('decide who sees results and who manages accounts', async () => {
    const people = Object.fromEntries(await Promise.all(['USER', 'STUDENT', 'EDUCATOR', 'SUPER_ADMIN'].map(async (r) => [r, await member(app, r)])));
    await agent().get('/api/admin/users').expect(401);
    for (const [role, results, users] of [['USER', 403, 403], ['STUDENT', 403, 403], ['EDUCATOR', 200, 403], ['SUPER_ADMIN', 200, 200]]) {
      await people[role].agent.get('/api/analytics/overview').expect(results);
      await people[role].agent.get('/api/admin/users').expect(users);
      await people[role].agent.get('/api/admin/activity').expect(users);
    }
    await people.EDUCATOR.agent.patch(`/api/admin/users/${people.EDUCATOR.id}`).send({ role: 'SUPER_ADMIN' }).expect(403);
  });

  it('let an administrator change others, at once, but not themselves', async () => {
    const [admin, other] = [await member(app, 'SUPER_ADMIN'), await member(app)];
    await admin.agent.patch(`/api/admin/users/${other.id}`).send({ role: 'EDUCATOR' }).expect(200);
    await other.agent.get('/api/analytics/overview').expect(200);
    await admin.agent.patch(`/api/admin/users/${other.id}`).send({ disabled: true }).expect(200);
    expect((await other.agent.get('/api/auth/me')).body.user).toBeNull();
    await agent().post('/api/auth/login').send({ email: other.email, password: 'a long test password' }).expect(403);
    await admin.agent.patch(`/api/admin/users/${admin.id}`).send({ role: 'USER' }).expect(409);
    await admin.agent.patch(`/api/admin/users/${other.id}`).send({}).expect(400);
    await admin.agent.patch('/api/admin/users/nonsense').send({ disabled: true }).expect(404);
    const found = await admin.agent.get(`/api/admin/users?q=${encodeURIComponent(other.email)}`).expect(200);
    expect(found.body.items).toEqual([expect.objectContaining({ email: other.email, disabled: true, role: 'EDUCATOR' })]);
    expect(JSON.stringify(found.body)).not.toContain('scrypt');
    const log = await admin.agent.get('/api/admin/activity').expect(200);
    expect(log.body.items.slice(0, 2).map((e) => e.action)).toEqual(['disabled', 'role-changed']);
  });

  it('show totals without names, and leave out scores the server did not mark', async () => {
    const [teacher, reader] = [await member(app, 'EDUCATOR'), await member(app)];
    const before = (await teacher.agent.get('/api/analytics/overview')).body;
    await sync(reader, [
      { type: 'quiz', id: 'muscular', answers: await answersTo('muscular', 1), at, day }, { type: 'quiz', id: 'muscular', score: 0, total: 8, at: at - 1, day },
    ]);
    const { body } = await teacher.agent.get('/api/analytics/overview').expect(200);
    expect(body.attempts).toBe(before.attempts + 1);
    expect(body.quizzes.find((q) => q.id === 'muscular')).toMatchObject({ attempts: 1, readers: 1, title: expect.any(String) });
    expect(body.missed.find((q) => q.id.includes(':'))).toMatchObject({ prompt: expect.any(String) });
    expect(JSON.stringify(body)).not.toMatch(/Reader|example\.com/);
  });
});
