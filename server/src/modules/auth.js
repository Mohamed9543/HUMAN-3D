import { Router } from 'express';
import { z } from 'zod';
import { HttpError, parse } from '../lib/http.js';
import { checkPassword, hashPassword, hashToken, newToken } from '../lib/secrets.js';
import { endSession, startSession } from '../lib/session.js';
import { logEvent, PasswordReset, Session, User } from '../models/account.js';

const RESET_LIFETIME = 60 * 60 * 1000;

export const Name = z.string({ error: 'Enter your name.' }).trim().min(1, 'Enter your name.').max(80, 'Use at most 80 characters.');
export const NewPassword = z.string({ error: 'Enter a password.' }).min(10, 'Use at least 10 characters.').max(128, 'Use at most 128 characters.');
const Email = z.string({ error: 'Enter your email address.' }).trim().toLowerCase().max(254, 'This address is too long.').pipe(z.email('Enter a valid email address.'));
const GivenPassword = z.string({ error: 'Enter your password.' }).min(1, 'Enter your password.').max(1000);

export const publicUser = (u) => ({ id: String(u._id), name: u.name, email: u.email, role: u.role, createdAt: u.createdAt });

export function authRoutes(limits) {
  const router = Router();

  router.get('/me', (req, res) => res.json({ user: req.user ? publicUser(req.user) : null }));

  router.post('/register', limits.register, async (req, res) => {
    const { name, email, password } = parse(z.strictObject({ name: Name, email: Email, password: NewPassword }), req.body);
    const taken = () => new HttpError(409, 'email_taken', 'An account with this email already exists.', { email: 'An account with this email already exists.' });
    if (await User.exists({ email })) throw taken();
    // Two requests can pass the check above together. The unique index stops the second one.
    const user = await User.create({ name, email, password: await hashPassword(password) }).catch((e) => { throw e.code === 11000 ? taken() : e; });
    await startSession(req, res, user);
    await logEvent(user, 'registered');
    res.status(201).json({ user: publicUser(user) });
  });

  router.post('/login', limits.signIn, async (req, res) => {
    const { email, password } = parse(z.strictObject({ email: Email, password: GivenPassword }), req.body);
    const user = await User.findOne({ email }).select('+password');
    if (!await checkPassword(password, user?.password)) throw new HttpError(401, 'wrong_credentials', 'The email or the password is not right.');
    if (user.disabled) throw new HttpError(403, 'account_disabled', 'This account has been disabled. Contact the person who runs this site.');
    await startSession(req, res, user);
    await logEvent(user, 'signed-in');
    res.json({ user: publicUser(user) });
  });

  router.post('/logout', async (req, res) => {
    await endSession(req, res);
    res.status(204).end();
  });

  router.post('/forgot-password', limits.forgot, async (req, res) => {
    const { mailer, config } = req.app.locals;
    const { email } = parse(z.strictObject({ email: Email }), req.body);
    if (!mailer.delivery) throw new HttpError(503, 'mail_unavailable', 'Password reset by email is not set up on this server.');
    // Answers before the work is done and always the same, so it does not reveal who has an account.
    res.status(202).json({ delivery: mailer.delivery });
    try {
      const user = await User.findOne({ email, disabled: false });
      if (!user) return;
      const token = newToken();
      await PasswordReset.deleteMany({ user: user._id });
      await PasswordReset.create({ _id: hashToken(token), user: user._id, expiresAt: new Date(Date.now() + RESET_LIFETIME) });
      await mailer.send({
        to: user.email,
        subject: 'Reset your HUMAN 3D password',
        // After the #, so the token is not sent to servers or saved in their logs.
        text: `Hello ${user.name},\n\nOpen this link within one hour to choose a new password:\n${config.appUrl}/reset-password#${token}\n\nIf you did not ask for this, ignore this message. Your password has not changed.`,
      });
    } catch (err) {
      req.log.error({ err }, 'The password reset mail could not be sent');
    }
  });

  router.post('/reset-password', limits.signIn[0], async (req, res) => {
    const { token, password } = parse(z.strictObject({ token: z.string().min(1).max(200), password: NewPassword }), req.body);
    const hash = await hashPassword(password);
    // Found and removed in one step, so a link works once.
    const reset = await PasswordReset.findOneAndDelete({ _id: hashToken(token), expiresAt: { $gt: new Date() } });
    const user = reset && await User.findOneAndUpdate({ _id: reset.user, disabled: false }, { password: hash });
    if (!user) throw new HttpError(400, 'reset_link_invalid', 'This link has expired or was already used. Ask for a new one.');
    await Session.deleteMany({ user: user._id });
    await logEvent(user, 'password-reset');
    res.status(204).end();
  });

  return router;
}
