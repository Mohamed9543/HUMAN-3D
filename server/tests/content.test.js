import mongoose from 'mongoose';
import request from 'supertest';
import { createCatalog } from '../../client/src/lib/catalog.js';
import { readFileSync } from 'node:fs';
import { AnatomicalRelationship, AnatomicalStructure, QuizQuestion } from '../src/models/content.js';
import { User } from '../src/models/account.js';
import { buildContent, seed, updateContent } from '../src/seed.js';
import { startApp, useDatabase } from './helpers.js';

useDatabase({ content: true });
const { app } = startApp();
const quiet = { info: () => {} };
const get = (url) => request(app).get(`/api${url}`);

describe('seed', () => {
  it('can run again without changing the number of records or the accounts', async () => {
    const before = await AnatomicalStructure.countDocuments();
    await User.create({ name: 'Kept', email: 'kept@example.com', password: 'x' });
    await AnatomicalStructure.create({ _id: 'removed-entry', name: 'Removed', system: 'skeletal', kind: 'entry', available: false });
    await seed({ info: () => {} });
    expect(await AnatomicalStructure.countDocuments()).toBe(before);
    expect(await User.exists({ email: 'kept@example.com' })).not.toBeNull();
  });

  it('runs by itself only when the content of the app has changed', async () => {
    expect(await updateContent(quiet)).toBe(false);
    await mongoose.connection.collection('contentversions').updateOne({ _id: 'anatomy' }, { $set: { version: 'older' } });
    await AnatomicalStructure.deleteOne({ _id: 'heart' });
    expect(await updateContent(quiet)).toBe(true);
    expect(await AnatomicalStructure.exists({ _id: 'heart' })).not.toBeNull();
  });

  it('links only to structures that exist', async () => {
    const ids = new Set(await AnatomicalStructure.distinct('_id'));
    expect((await AnatomicalRelationship.find().lean()).filter((r) => !ids.has(r.from) || !ids.has(r.to))).toEqual([]);
    expect((await QuizQuestion.find().lean()).filter((q) => !ids.has(q.structure))).toEqual([]);
    expect(buildContent().every(([, docs]) => docs.length)).toBe(true);
  });
});

describe('anatomy', () => {
  it('lists the twelve systems and describes one', async () => {
    expect((await get('/anatomy/systems').expect(200)).body.items).toHaveLength(12);
    const { body } = await get('/anatomy/systems/cardiovascular').expect(200);
    expect(body.principal.map((p) => p.id)).toContain('heart');
    await get('/anatomy/systems/none').expect(404);
  });

  it('filters structures by system, in pages', async () => {
    const { body } = await get('/anatomy/structures?system=respiratory&limit=5').expect(200);
    expect(body.items).toHaveLength(5);
    expect(body.items.every((s) => s.system === 'respiratory' || s.alsoIn.includes('respiratory'))).toBe(true);
    const next = await get('/anatomy/structures?system=respiratory&limit=5&page=2').expect(200);
    expect(next.body.items[0].id).not.toBe(body.items[0].id);
    const missing = await get('/anatomy/structures?available=false').expect(200);
    expect(missing.body.items.every((s) => !s.available)).toBe(true);
  });

  it('checks the query', async () => {
    await get('/anatomy/structures?limit=1000').expect(400);
    await get('/anatomy/structures?unknown=1').expect(400);
    await get('/anatomy/structures?system[$ne]=x').expect(400);
    await get('/anatomy/search').expect(400);
  });

  it('describes a structure with its links, sources and 3D file', async () => {
    const { body } = await get('/anatomy/organs/heart').expect(200);
    expect(body).toMatchObject({ id: 'heart', scientificName: 'Cor', available: true, asset: { file: '/models/cardiovascular.glb' } });
    expect(body.related.map((r) => r.id)).toContain('left-lung');
    expect(body.children.length).toBeGreaterThan(10);
    expect(body.references[0].url).toMatch(/^https:/);
    await get('/anatomy/organs/FMA59763').expect(404);
    const uterus = await get('/anatomy/structures/uterus').expect(200);
    expect(uterus.body).toMatchObject({ available: false, asset: null });
    expect(uterus.body.unavailableReason).toBeTruthy();
  });

  it('finds the same structures as the app, in the same order', async () => {
    const catalog = createCatalog(JSON.parse(readFileSync(new URL('../../client/public/models/catalog.json', import.meta.url), 'utf8')));
    for (const q of ['heart', 'left femur', 'cor', 'art ren', 'thyroid']) {
      const { body } = await get(`/anatomy/search?q=${encodeURIComponent(q)}`).expect(200);
      expect(body.items.map((i) => i.id), q).toEqual(catalog.search(q, { limit: 20 }).map((u) => u.id));
    }
    expect((await get('/anatomy/search?q=.*').expect(200)).body.items).toEqual([]);
    expect((await get('/anatomy/search?q=heart&system=skeletal').expect(200)).body.items.every((s) => s.system === 'skeletal')).toBe(true);
  });
});

describe('learning', () => {
  it('lists five tours whose stops can be opened', async () => {
    const { body } = await get('/learning/tours').expect(200);
    expect(body.items).toHaveLength(5);
    await get(`/anatomy/structures/${body.items[0].stops[0].structure}`).expect(200);
  });

  it('shows a quiz without the answers', async () => {
    expect((await get('/learning/quizzes').expect(200)).body.items).toHaveLength(9);
    const { body } = await get('/learning/quizzes/mixed').expect(200);
    expect(body.questions).toHaveLength(10);
    for (const q of body.questions) {
      expect(q).not.toHaveProperty('answer');
      expect('structure' in q).toBe(q.kind === 'model');
    }
    await get('/learning/quizzes/none').expect(404);
  });
});
