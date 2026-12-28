import { Router } from 'express';
import { z } from 'zod';
import { HttpError, notFound, parse } from '../lib/http.js';
import { checkPassword, hashPassword } from '../lib/secrets.js';
import { endSession, signedIn, startSession } from '../lib/session.js';
import { ActivityLog, Bookmark, logEvent, PasswordReset, Session, User } from '../models/account.js';
import { AnatomicalStructure } from '../models/content.js';
import { Name, NewPassword, publicUser } from './auth.js';
import { applyOps, clearProgress, readProgress, today } from './progress.js';

const StructureId = z.string().regex(/^[\w-]{1,80}$/, 'is not a structure id');

async function confirmPassword(req, password) {
  const user = await User.findById(req.user._id).select('+password');
  if (!await checkPassword(password, user.password)) throw new HttpError(403, 'wrong_password', 'Your current password is not right.', { password: 'This is not your current password.' });
  return user;
}

export function userRoutes(limits) {
  const router = Router();
  router.use(signedIn);

  router.patch('/me', async (req, res) => {
    const { name } = parse(z.strictObject({ name: Name }), req.body);
    res.json({ user: publicUser(await User.findByIdAndUpdate(req.user._id, { name }, { returnDocument: 'after' })) });
  });

  router.put('/me/password', limits.password, async (req, res) => {
    const { password, newPassword } = parse(z.strictObject({ password: z.string().max(1000), newPassword: NewPassword }), req.body);
    const user = await confirmPassword(req, password);
    user.password = await hashPassword(newPassword);
    await user.save();
    // Signs out every device, then signs this one in again.
    await Promise.all([Session.deleteMany({ user: user._id }), PasswordReset.deleteMany({ user: user._id })]);
    await startSession(req, res, user);
    await logEvent(user, 'password-changed');
    res.status(204).end();
  });

  router.delete('/me', limits.password, async (req, res) => {
    const { password } = parse(z.strictObject({ password: z.string().max(1000) }), req.body);
    const { _id: user } = await confirmPassword(req, password);
    // The account goes last: if a step before it fails, the owner can still sign in and try again.
    await clearProgress(user);
    await Promise.all([ActivityLog.deleteMany({ user }), PasswordReset.deleteMany({ user }), Session.deleteMany({ user })]);
    await User.deleteOne({ _id: user });
    await endSession(req, res);
    res.status(204).end();
  });

  router.get('/progress', async (req, res) => res.json(await readProgress(req.user._id)));

  router.post('/progress/sync', limits.sync, async (req, res) => {
    const { user, ops } = parse(z.strictObject({ user: z.string(), ops: z.array(z.unknown()).max(500) }), req.body);
    // Another tab may have signed in as someone else since this page was opened.
    if (user !== String(req.user._id)) throw new HttpError(409, 'other_account', 'You are now signed in with another account.');
    await applyOps(req.user._id, ops);
    res.json(await readProgress(req.user._id));
  });

  router.delete('/progress', async (req, res) => {
    await clearProgress(req.user._id);
    res.status(204).end();
  });

  router.get('/bookmarks', async (req, res) => {
    const items = await Bookmark.find({ user: req.user._id }).sort({ at: -1 }).lean();
    res.json({ items: items.map((b) => ({ id: b.structure, at: b.at })) });
  });

  router.post('/bookmarks', async (req, res) => {
    const { id } = parse(z.strictObject({ id: StructureId }), req.body);
    if (!await AnatomicalStructure.exists({ _id: id })) throw notFound('This structure');
    await applyOps(req.user._id, [{ type: 'bookmark', id, on: true, at: Date.now(), day: today() }]);
    const saved = await Bookmark.findOne({ user: req.user._id, structure: id }).lean();
    res.status(201).json({ id, at: saved.at });
  });

  router.delete('/bookmarks/:id', async (req, res) => {
    const { deletedCount } = await Bookmark.deleteOne({ user: req.user._id, structure: parse(StructureId, req.params.id) });
    if (!deletedCount) throw notFound('This bookmark');
    res.status(204).end();
  });

  return router;
}
