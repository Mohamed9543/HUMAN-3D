import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliCompressSync } from 'node:zlib';
import request from 'supertest';
import { readConfig } from '../src/config.js';
import { hashPassword } from '../src/lib/secrets.js';
import { Session, User, PasswordReset } from '../src/models/account.js';
import { member, PASSWORD, startApp, useDatabase } from './helpers.js';

useDatabase();
let app; let mails; let agent;
beforeEach(() => { ({ app, mails, agent } = startApp()); });

describe('registration', () => {
  it('creates an account, signs it in and never returns or stores the password', async () => {
    const a = agent();
    const res = await a.post('/api/auth/register').send({ name: ' Ada ', email: 'ADA@Example.com ', password: PASSWORD }).expect(201);
    expect(res.body.user).toMatchObject({ name: 'Ada', email: 'ada@example.com', role: 'USER' });
    expect(JSON.stringify(res.body)).not.toContain('password');
    const [cookie] = res.headers['set-cookie'];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    const stored = await User.findOne({ email: 'ada@example.com' }).select('+password');
    expect(stored.password).toMatch(/^scrypt\$32768\$8\$3\$/);
    // A stolen copy of the sessions must not contain a usable cookie.
    expect(await Session.exists({ _id: cookie.match(/human3d=([^;]+)/)[1] })).toBeNull();
    expect((await a.get('/api/auth/me').expect(200)).body.user.name).toBe('Ada');
  });

  it('names each field that is wrong', async () => {
    const res = await agent().post('/api/auth/register').send({ name: '', email: 'nope', password: 'short' }).expect(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['email', 'name', 'password']);
  });

  it('does not let anyone choose a role', async () => {
    await agent().post('/api/auth/register').send({ name: 'Eve', email: 'eve@example.com', password: PASSWORD, role: 'SUPER_ADMIN' }).expect(400);
    expect(await User.exists({ email: 'eve@example.com' })).toBeNull();
  });

  it('refuses a second account with the same email, even at the same moment', async () => {
    const body = { name: 'Twin', email: 'twin@example.com', password: PASSWORD };
    const codes = (await Promise.all([1, 2, 3].map(() => agent().post('/api/auth/register').send(body)))).map((r) => r.status);
    expect(codes.sort()).toEqual([201, 409, 409]);
  });
});

describe('sign-in', () => {
  it('gives the same answer for a wrong password and an unknown email', async () => {
    const { email } = await member(app);
    const wrong = await agent().post('/api/auth/login').send({ email, password: 'not the password' }).expect(401);
    const unknown = await agent().post('/api/auth/login').send({ email: 'nobody@example.com', password: 'not the password' }).expect(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('rejects objects where text is expected', async () => {
    await member(app);
    await agent().post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } }).expect(400);
  });

  it('issues a new session each time and ends it at sign-out', async () => {
    const { agent: a, email, id } = await member(app);
    const [first] = await Session.find({ user: id });
    const login = await a.post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
    const sessions = await Session.find({ user: id });
    expect(sessions).toHaveLength(1);
    expect(sessions[0]._id).not.toBe(first._id);
    await a.post('/api/auth/logout').expect(204);
    // The old cookie is dead on the server too, not only removed from the browser.
    const res = await request(app).get('/api/users/progress').set('Cookie', login.headers['set-cookie'][0].split(';')[0]);
    expect(res.status).toBe(401);
  });

  it('ignores an expired session', async () => {
    const { agent: a, id } = await member(app);
    await Session.updateMany({ user: id }, { expiresAt: new Date(Date.now() - 1000) });
    expect((await a.get('/api/auth/me')).body.user).toBeNull();
  });

  it('stops after ten wrong passwords for one account, and leaves others alone', async () => {
    const { email } = await member(app);
    const other = await member(app);
    for (let i = 0; i < 10; i++) await agent().post('/api/auth/login').send({ email, password: 'wrong' }).expect(401);
    await agent().post('/api/auth/login').send({ email, password: PASSWORD }).expect(429);
    await agent().post('/api/auth/login').send({ email: other.email, password: PASSWORD }).expect(200);
  });

  it('counts sign-ins that succeed too', async () => {
    const { email } = await member(app);
    const res = await agent().post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
    expect(res.headers.ratelimit).toMatch(/"300-in-15min"; r=299/);
  });
});

describe('requests from other sites', () => {
  it('are refused when they change something', async () => {
    const { agent: a } = await member(app);
    await a.post('/api/auth/logout').set('Origin', 'https://evil.example').expect(403);
    await a.post('/api/auth/logout').set('Origin', 'null').expect(403);
    expect((await a.get('/api/auth/me')).body.user).not.toBeNull();
    await a.post('/api/auth/logout').set('Origin', 'http://localhost:5173').expect(204);
  });

  it('get no permission to read answers', async () => {
    const res = await request(app).get('/api/auth/me').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('password reset', () => {
  const ask = async (email) => {
    const res = await request(app).post('/api/auth/forgot-password').send({ email });
    // The mail is sent after the answer.
    await new Promise((r) => { setTimeout(r, 150); });
    return res;
  };

  it('changes the password once, ends every session, and answers the same for an unknown email', async () => {
    const { agent: a, email } = await member(app);
    const known = await ask(email);
    const unknown = await ask('nobody@example.com');
    expect([known.status, known.body]).toEqual([unknown.status, unknown.body]);
    expect(mails).toHaveLength(1);
    expect(mails[0].to).toBe(email);
    const token = mails[0].text.match(/reset-password#(\S+)/)[1];
    expect(await PasswordReset.exists({ _id: token })).toBeNull();

    await request(app).post('/api/auth/reset-password').send({ token, password: 'short' }).expect(400);
    await request(app).post('/api/auth/reset-password').send({ token, password: 'a brand new password' }).expect(204);
    await request(app).post('/api/auth/reset-password').send({ token, password: 'another new password' }).expect(400);
    expect((await a.get('/api/auth/me')).body.user).toBeNull();
    await agent().post('/api/auth/login').send({ email, password: PASSWORD }).expect(401);
    await agent().post('/api/auth/login').send({ email, password: 'a brand new password' }).expect(200);
  });

  it('refuses an expired link, and a newer link replaces the older one', async () => {
    const { email, id } = await member(app);
    await ask(email);
    await ask(email);
    const [first, second] = mails.map((m) => m.text.match(/#(\S+)/)[1]);
    await request(app).post('/api/auth/reset-password').send({ token: first, password: 'a brand new password' }).expect(400);
    await PasswordReset.updateMany({ user: id }, { expiresAt: new Date(Date.now() - 1000) });
    await request(app).post('/api/auth/reset-password').send({ token: second, password: 'a brand new password' }).expect(400);
  });

  it('says so when the server cannot send mail', async () => {
    const off = startApp({}, { mailer: { delivery: null } });
    const res = await request(off.app).post('/api/auth/forgot-password').send({ email: 'a@example.com' }).expect(503);
    expect(res.body.error.code).toBe('mail_unavailable');
  });
});

describe('own account', () => {
  it('changes the name, and the password only with the current one', async () => {
    const { agent: a, email } = await member(app);
    const elsewhere = agent();
    await elsewhere.post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
    expect((await a.patch('/api/users/me').send({ name: 'New name' }).expect(200)).body.user.name).toBe('New name');
    await a.patch('/api/users/me').send({ name: 'X', role: 'SUPER_ADMIN' }).expect(400);
    await a.put('/api/users/me/password').send({ password: 'wrong', newPassword: 'a brand new password' }).expect(403);
    await a.put('/api/users/me/password').send({ password: PASSWORD, newPassword: 'a brand new password' }).expect(204);
    expect((await a.get('/api/auth/me')).body.user).not.toBeNull();
    expect((await elsewhere.get('/api/auth/me')).body.user).toBeNull();
  });

  it('is deleted with everything that belongs to it', async () => {
    const { agent: a, email, id } = await member(app);
    await a.delete('/api/users/me').send({ password: 'wrong' }).expect(403);
    await a.delete('/api/users/me').send({ password: PASSWORD }).expect(204);
    expect(await User.exists({ _id: id })).toBeNull();
    expect(await Session.exists({ user: id })).toBeNull();
    await agent().post('/api/auth/login').send({ email, password: PASSWORD }).expect(401);
  });
});

describe('settings and errors', () => {
  it('stops with a clear message when production is not set up', () => {
    expect(() => readConfig({ NODE_ENV: 'production' })).toThrow(/MONGODB_URL.*required[\s\S]*APP_URL.*required/);
    expect(() => readConfig({ NODE_ENV: 'production', MONGODB_URL: 'mongodb://db/x', APP_URL: 'http://example.com' })).toThrow(/https/);
    expect(readConfig({ NODE_ENV: 'development', SMTP_URL: '' }).smtpUrl).toBeNull();
    expect(readConfig({ NODE_ENV: 'production', MONGODB_URL: 'mongodb://db/x', RENDER_EXTERNAL_URL: 'https://a.onrender.com' }).appUrl).toBe('https://a.onrender.com');
    expect(() => readConfig({ SMTP_URL: 'smtps://mail.example' })).toThrow(/MAIL_FROM/);
  });

  it('keeps the API on its own port in development, and on the host’s port in production', () => {
    const production = { NODE_ENV: 'production', MONGODB_URL: 'mongodb://db/x', APP_URL: 'https://human3d.example' };
    expect(readConfig({ PORT: '5173' }).port).toBe(4000);
    expect(readConfig({ PORT: '5173', API_PORT: '4100' }).port).toBe(4100);
    expect(readConfig({ ...production, PORT: '8080' }).port).toBe(8080);
  });

  it('marks the cookie as secure behind https', async () => {
    const secure = startApp({ NODE_ENV: 'production', MONGODB_URL: 'mongodb://db/x', APP_URL: 'https://human3d.example' });
    const res = await request(secure.app).post('/api/auth/register').send({ name: 'S', email: 'secure@example.com', password: PASSWORD }).expect(201);
    expect(res.headers['set-cookie'][0]).toMatch(/^__Host-human3d=.*Secure/);
    expect(res.headers['strict-transport-security']).toBeDefined();
  });

  it('answers bad requests in one format and hides details of failures', async () => {
    expect((await request(app).get('/api/nothing').expect(404)).body.error.code).toBe('not_found');
    expect((await request(app).post('/api/auth/login').type('json').send('{').expect(400)).body.error.code).toBe('invalid_json');
    const spy = vi.spyOn(User, 'findOne').mockImplementationOnce(() => { throw new Error('secret detail'); });
    const res = await request(app).post('/api/auth/login').send({ email: 'a@example.com', password: 'x' }).expect(500);
    expect(JSON.stringify(res.body)).not.toContain('secret detail');
    spy.mockRestore();
  });

  it('answers a missing file or an unreadable address as such, not as a failure of the server', async () => {
    const dist = await mkdtemp(join(tmpdir(), 'human3d-'));
    await writeFile(join(dist, 'index.html'), '<title>app</title>');
    const site = startApp({}, { dist }).app;
    expect((await request(site).get('/learn').expect(200)).text).toContain('app');
    await request(site).get('/assets/from-an-older-version.js').expect(404);
    await request(site).get('/%E0%A4%A').expect(400);
    await request(site).get('/api/anatomy/structures/%E0%A4%A').expect(400);
    await rm(dist, { recursive: true });
  });

  it('sends the compressed copy of a file to browsers that can read it', async () => {
    const dist = await mkdtemp(join(tmpdir(), 'human3d-'));
    await writeFile(join(dist, 'data.json'), '{"plain":true}');
    await writeFile(join(dist, 'data.json.br'), brotliCompressSync('{"packed":true}'));
    const site = startApp({}, { dist }).app;
    const packed = await request(site).get('/data.json').set('Accept-Encoding', 'gzip, br').expect(200).expect('Content-Encoding', 'br').expect('Content-Type', /json/);
    expect(packed.body).toEqual({ packed: true });
    const plain = await request(site).get('/data.json').set('Accept-Encoding', 'identity').expect(200).expect('Vary', /Accept-Encoding/);
    expect(plain.headers['content-encoding']).toBeUndefined();
    expect(plain.body).toEqual({ plain: true });
    await rm(dist, { recursive: true });
  });

  it('gives each password its own salt', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });
});
