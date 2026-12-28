import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { escapeRegExp, HttpError, notFound, page, paged, parse } from '../lib/http.js';
import { allow } from '../lib/session.js';
import { ActivityLog, logEvent, PasswordReset, ROLES, Session, User } from '../models/account.js';
import { publicUser } from './auth.js';

const adminUser = (u) => ({ ...publicUser(u), disabled: u.disabled });

export function administrationRoutes() {
  const router = Router();
  router.use(...allow('SUPER_ADMIN'));

  router.get('/users', async (req, res) => {
    const { q, role, ...where } = parse(z.strictObject({ q: z.string().trim().max(100).optional(), role: z.enum(ROLES).optional(), ...page }), req.query);
    const text = q && new RegExp(escapeRegExp(q), 'i');
    const filter = { ...(text && { $or: [{ name: text }, { email: text }] }), ...(role && { role }) };
    const result = await paged(() => User.find(filter), { createdAt: -1, _id: -1 }, where);
    res.json({ ...result, items: result.items.map(adminUser) });
  });

  router.patch('/users/:id', async (req, res) => {
    const change = parse(z.strictObject({ role: z.enum(ROLES).optional(), disabled: z.boolean().optional() }).refine((c) => Object.keys(c).length, 'Nothing to change.'), req.body);
    if (!mongoose.isValidObjectId(req.params.id)) throw notFound('This account');
    // Keeps at least one administrator: nobody can lock themselves out.
    if (req.params.id === String(req.user._id)) throw new HttpError(409, 'own_account', 'You cannot change your own role or disable your own account.');
    const before = await User.findByIdAndUpdate(req.params.id, change).lean();
    if (!before) throw notFound('This account');
    if (change.disabled) await Promise.all([Session.deleteMany({ user: before._id }), PasswordReset.deleteMany({ user: before._id })]);
    if (change.role && change.role !== before.role) await logEvent(before, 'role-changed', { actor: req.user, detail: `${before.role} to ${change.role}` });
    if (change.disabled !== undefined && change.disabled !== before.disabled) await logEvent(before, change.disabled ? 'disabled' : 'enabled', { actor: req.user });
    res.json({ user: adminUser({ ...before, ...change }) });
  });

  router.get('/activity', async (req, res) => {
    const where = parse(z.strictObject(page), req.query);
    const result = await paged(() => ActivityLog.find().populate('user actor', 'name email'), { at: -1, _id: -1 }, where);
    const person = (u) => u && { id: String(u._id), name: u.name, email: u.email };
    res.json({ ...result, items: result.items.map((e) => ({ id: String(e._id), at: e.at, action: e.action, detail: e.detail, user: person(e.user), actor: person(e.actor) })) });
  });

  return router;
}
