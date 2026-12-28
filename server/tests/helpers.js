import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { pino } from 'pino';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';
import { User } from '../src/models/account.js';
import { seed } from '../src/seed.js';

const silent = pino({ level: 'silent' });
export const PASSWORD = 'a long test password';

/** Each test file gets its own database, which is dropped at the end. Needs a running MongoDB. */
export function useDatabase({ content = false } = {}) {
  beforeAll(async () => {
    const url = new URL(process.env.TEST_MONGODB_URL ?? 'mongodb://127.0.0.1:27017');
    url.pathname = `/human3d_test_${randomBytes(6).toString('hex')}`;
    await mongoose.connect(url.href, { serverSelectionTimeoutMS: 5000 });
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
    if (content) await seed(silent);
  });
  afterAll(async () => {
    if (mongoose.connection.name?.startsWith('human3d_test_')) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}

export function startApp(env = {}, options = {}) {
  const mails = [];
  const mailer = { delivery: 'email', send: async (m) => { mails.push(m); } };
  const app = createApp(readConfig({ NODE_ENV: 'test', ...env }), silent, { mailer, dist: 'does-not-exist', ...options });
  return { app, mails, agent: () => request.agent(app) };
}

let n = 0;
/** A signed-in browser with a new account. */
export async function member(app, role) {
  const agent = request.agent(app);
  const email = `reader${++n}@example.com`;
  const { body } = await agent.post('/api/auth/register').send({ name: `Reader ${n}`, email, password: PASSWORD }).expect(201);
  if (role) await User.updateOne({ email }, { role });
  return { agent, email, id: body.user.id };
}
