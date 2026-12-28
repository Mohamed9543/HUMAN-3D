import { Router } from 'express';
import { z } from 'zod';
import { matchScore, normalise } from '../../../client/src/lib/catalog.js';
import { escapeRegExp, notFound, page, paged, parse } from '../lib/http.js';
import { AnatomicalAsset, AnatomicalRelationship, AnatomicalStructure, AnatomicalSystem, Organ } from '../models/content.js';

const Slug = z.string().regex(/^[\w-]{1,80}$/);
const inSystem = (system) => (system ? { $or: [{ system }, { alsoIn: system }] } : {});
const brief = 'name scientificName commonName system alsoIn group side available kind';

/** `_id` is called `id` outside the database, and fields only the server needs are left out. */
export const present = ({ _id, names, createdAt, updatedAt, order, ...rest }) => ({ id: _id, ...rest });

async function fullStructure(doc) {
  if (!doc) throw notFound('This structure');
  const [links, children, asset] = await Promise.all([
    AnatomicalRelationship.find({ from: doc._id, type: 'related' }).lean(),
    AnatomicalStructure.find({ parent: doc._id }).select(brief).sort('name').lean(),
    doc.asset ? AnatomicalAsset.findById(doc.asset).lean() : null,
  ]);
  const related = await AnatomicalStructure.find({ _id: { $in: links.map((l) => l.to) } }).select(brief).lean();
  return { ...present(doc), asset: asset && present(asset), related: related.map(present), children: children.map(present) };
}

export function anatomyRoutes() {
  const router = Router();

  router.get('/systems', async (req, res) => {
    res.json({ items: (await AnatomicalSystem.find().sort('order').lean()).map(present) });
  });

  router.get('/systems/:id', async (req, res) => {
    const system = await AnatomicalSystem.findById(parse(Slug, req.params.id)).lean();
    if (!system) throw notFound('This system');
    const principal = await AnatomicalStructure.find({ _id: { $in: system.principal } }).select(brief).lean();
    res.json({ ...present(system), principal: system.principal.map((id) => principal.find((p) => p._id === id)).filter(Boolean).map(present) });
  });

  router.get('/structures', async (req, res) => {
    const { system, kind, available, ...where } = parse(z.strictObject({
      system: Slug.optional(), kind: z.enum(['structure', 'organ', 'entry']).optional(), available: z.stringbool().optional(), ...page,
    }), req.query);
    const filter = { ...inSystem(system), ...(kind && { kind }), ...(available !== undefined && { available }) };
    const result = await paged(() => AnatomicalStructure.find(filter).select(brief), { name: 1, _id: 1 }, where);
    res.json({ ...result, items: result.items.map(present) });
  });

  router.get('/structures/:id', async (req, res) => res.json(await fullStructure(await AnatomicalStructure.findById(parse(Slug, req.params.id)).lean())));
  router.get('/organs/:id', async (req, res) => res.json(await fullStructure(await Organ.findById(parse(Slug, req.params.id)).lean())));

  router.get('/search', async (req, res) => {
    const { q, system, limit } = parse(z.strictObject({ q: z.string().trim().min(1).max(100), system: Slug.optional(), limit: page.limit }), req.query);
    const query = normalise(q);
    if (!query) return res.json({ items: [] });
    // The database narrows the list down, then the ranking of the app puts it in order.
    const words = query.split(' ').map((w) => ({ names: new RegExp(escapeRegExp(w)) }));
    const found = await AnatomicalStructure.find({ $and: [inSystem(system), ...words] }).select(`${brief} names contentKey`).lean();
    const items = found
      .map((s) => ({ s, score: matchScore(query, { names: s.names, name: s.name, isOrgan: s.kind === 'organ', isWritten: !!s.contentKey }) }))
      .filter((h) => h.score).sort((a, b) => b.score - a.score || a.s.name.localeCompare(b.s.name)).slice(0, limit)
      .map(({ s: { contentKey, ...s } }) => present(s));
    res.json({ items });
  });

  return router;
}
