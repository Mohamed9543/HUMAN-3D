import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { HttpError } from './http.js';

const MINUTE = 60_000;
// shortcut: counts live in this process, move them to Redis when more than one server runs.
const limit = (windowMs, max, options) => rateLimit({
  windowMs, limit: max, standardHeaders: 'draft-8', legacyHeaders: false,
  handler: (req, res, next) => next(new HttpError(429, 'too_many_requests', 'Too many attempts. Wait a few minutes, then try again.')),
  ...options,
});
const address = (req) => ipKeyGenerator(req.ip);
const account = (req) => String(req.user._id);
const addressAndEmail = (req) => `${address(req)} ${String(req.body?.email ?? '').trim().toLowerCase().slice(0, 254)}`;

/** Limits by address leave room for a classroom that shares one. Limits by address and email stop guessing at one account. */
export const createLimits = () => ({
  api: limit(MINUTE, 1500),
  // The first counts every sign-in, right or wrong: checking a password is slow on purpose, and each one saves a session.
  signIn: [limit(15 * MINUTE, 300), limit(15 * MINUTE, 100, { skipSuccessfulRequests: true }), limit(15 * MINUTE, 10, { skipSuccessfulRequests: true, keyGenerator: addressAndEmail })],
  register: limit(60 * MINUTE, 60),
  forgot: [limit(60 * MINUTE, 60), limit(60 * MINUTE, 5, { keyGenerator: addressAndEmail })],
  // Guessing the current password from an open session.
  password: limit(15 * MINUTE, 10, { keyGenerator: account }),
  // The app sends at most one list a second.
  sync: limit(MINUTE, 90, { keyGenerator: account }),
});
