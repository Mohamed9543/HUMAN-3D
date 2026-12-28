import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { MIXED, QUIZZES } from '../../client/src/data/quizzes.js';
import { REFERENCES } from '../../client/src/data/references.js';
import { SYSTEMS } from '../../client/src/data/systems.js';
import { TOURS } from '../../client/src/data/tours.js';
import { createCatalog, searchNames } from '../../client/src/lib/catalog.js';
import { SOURCES } from '../../client/src/lib/describe.js';
import { questionOf } from '../../client/src/lib/quiz.js';
import { readConfig } from './config.js';
import { AnatomicalAsset, AnatomicalRelationship, AnatomicalStructure, AnatomicalSystem, LearningTour, Quiz, QuizQuestion } from './models/content.js';

const CATALOG = new URL('../../client/public/models/catalog.json', import.meta.url);

/** The same written content and 3D catalog the app ships with, as database records. */
export function buildContent() {
  const raw = JSON.parse(readFileSync(CATALOG, 'utf8'));
  const catalog = createCatalog(raw);
  const references = (ids = []) => ids.map((id) => REFERENCES[id]);
  // Selectable organs win over larger groupings, such as the skull, that share a part with them.
  const parentOf = new Map();
  for (const organ of raw.organs.toSorted((a, b) => (a.pick !== false) - (b.pick !== false))) for (const part of organ.parts) parentOf.set(part, organ.id);

  const structures = catalog.units.map((u) => ({
    _id: u.id, kind: u.kind, name: u.name, names: [...new Set(searchNames(u))], fma: u.fma ?? undefined,
    scientificName: u.content?.name, commonName: u.content?.common, system: u.system, alsoIn: u.also, group: u.group, side: u.side ?? undefined,
    parent: u.kind === 'structure' ? parentOf.get(u.id) : undefined, contentKey: u.contentKey ?? undefined,
    description: u.content?.description, functions: u.content?.functions ?? [], location: u.content?.location,
    structure: u.content?.structure, note: u.content?.note, references: references(u.content?.refs),
    asset: u.available ? u.system : undefined, available: u.available, unavailableReason: u.content?.unavailable,
    ...(u.kind === 'organ' && { parts: u.parts.map((i) => catalog.structures[i].id) }),
  }));
  const links = [
    ...catalog.units.flatMap((u) => catalog.related(u).map((r) => ({ from: u.id, to: r.id, type: 'related' }))),
    ...raw.organs.flatMap((o) => o.parts.map((part) => ({ from: part, to: o.id, type: 'part-of' }))),
  ];
  const quizzes = [...QUIZZES, MIXED];
  return [
    [AnatomicalSystem, SYSTEMS.map((s, order) => ({
      _id: s.id, order, name: s.name, color: s.color, summary: s.summary, overview: s.overview, relations: s.relations,
      principal: s.key.map((k) => catalog.resolve(k).id), structures: catalog.countIn(s.id), references: references(s.refs),
    }))],
    [AnatomicalAsset, Object.entries(raw.packs).map(([id, p]) => ({
      _id: id, file: `/models/${p.file}`, bytes: p.bytes, structures: p.structures, triangles: p.triangles, license: 'CC BY 4.0',
      sources: [...new Set(catalog.units.filter((u) => u.available && u.system === id).map((u) => SOURCES[u.source].url))],
    }))],
    [AnatomicalStructure, structures],
    [AnatomicalRelationship, [...new Map(links.map((l) => [`${l.from}|${l.type}|${l.to}`, l])).entries()].map(([_id, l]) => ({ _id, ...l }))],
    [LearningTour, TOURS.map((t, order) => ({
      _id: t.id, order, title: t.title, goal: t.goal, intro: t.intro, system: t.system,
      stops: t.stops.map((s) => { const unit = catalog.resolve(s.key); return { structure: unit.id, name: unit.name, lead: s.lead }; }),
    }))],
    [Quiz, quizzes.map((q, order) => ({ _id: q.id, order, title: q.title, systems: q.systems, size: q.size ?? q.questions.length, mixed: q === MIXED }))],
    [QuizQuestion, QUIZZES.flatMap((quiz) => quiz.questions.map((q) => {
      const { id, kind, prompt, detail, unit, options, answer } = questionOf(catalog, q);
      return { _id: id, quiz: quiz.id, kind, prompt, detail, structure: unit.id, options, answer };
    }))],
  ];
}

/** Changes whenever a file changes that the records are made from. */
function contentVersion() {
  const data = new URL('../../client/src/data/', import.meta.url);
  const lib = ['catalog', 'describe', 'quiz'].map((name) => new URL(`../../client/src/lib/${name}.js`, import.meta.url));
  const files = [CATALOG, ...readdirSync(data).sort().map((name) => new URL(name, data)), ...lib, new URL('./models/content.js', import.meta.url), new URL(import.meta.url)];
  const hash = createHash('sha256');
  for (const file of files) hash.update(readFileSync(file));
  return hash.digest('hex');
}
const versions = () => mongoose.connection.collection('contentversions');

/** Writes the content if this version of the app has other content than the database. Returns whether it did. */
export async function updateContent(logger) {
  if ((await versions().findOne({ _id: 'anatomy' }))?.version === contentVersion()) return false;
  await seed(logger);
  return true;
}

/** Writes the content and removes content that no longer exists. Accounts and progress are never touched. */
export async function seed(logger) {
  for (const [Model, records] of buildContent()) {
    const docs = records.map((r) => new Model(r));
    await Promise.all(docs.map((doc) => doc.validate()));
    const now = new Date();
    await Model.collection.bulkWrite(docs.map((doc) => ({
      replaceOne: { filter: { _id: doc._id }, replacement: { ...doc.toObject({ virtuals: false }), createdAt: now, updatedAt: now }, upsert: true },
    })), { ordered: false });
    await Model.deleteMany({ _id: { $nin: docs.map((d) => d._id) } });
    logger.info(`${Model.modelName}: ${docs.length}`);
  }
  // Last, so an update that was interrupted runs again.
  await versions().replaceOne({ _id: 'anatomy' }, { version: contentVersion() }, { upsert: true });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mongoose.connect(readConfig().mongoUrl);
  await seed({ info: console.log });
  await mongoose.disconnect();
}
