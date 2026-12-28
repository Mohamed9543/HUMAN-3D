import { Session, User } from '../models/account.js';
import { HttpError } from './http.js';
import { hashToken, newToken } from './secrets.js';

const LIFETIME = 30 * 24 * 60 * 60 * 1000;
const RENEW_AFTER = 24 * 60 * 60 * 1000;

const cookieName = (config) => (config.https ? '__Host-human3d' : 'human3d');
const cookieOptions = (config) => ({ httpOnly: true, sameSite: 'lax', secure: config.https, path: '/' });
const readCookie = (req, name) => req.headers.cookie?.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
const setCookie = (res, config, token) => res.cookie(cookieName(config), token, { ...cookieOptions(config), maxAge: LIFETIME });

export async function startSession(req, res, user) {
  const { config } = req.app.locals;
  // A new token at every sign-in, so a cookie planted beforehand is worth nothing.
  if (req.session) await Session.deleteOne({ _id: req.session });
  const token = newToken();
  await Session.create({ _id: hashToken(token), user: user._id, expiresAt: new Date(Date.now() + LIFETIME) });
  setCookie(res, config, token);
}

export async function endSession(req, res) {
  if (req.session) await Session.deleteOne({ _id: req.session });
  res.clearCookie(cookieName(req.app.locals.config), cookieOptions(req.app.locals.config));
}

/** Sets req.user and req.session from the cookie. Role and status come from the database at every request. */
export async function readSession(req, res, next) {
  const { config } = req.app.locals;
  const token = readCookie(req, cookieName(config));
  if (!token) return next();
  const session = await Session.findOne({ _id: hashToken(token), expiresAt: { $gt: new Date() } }).lean();
  const user = session && await User.findById(session.user).lean();
  if (!user || user.disabled) return next();
  Object.assign(req, { user, session: session._id });
  if (session.expiresAt - Date.now() < LIFETIME - RENEW_AFTER) {
    await Session.updateOne({ _id: session._id }, { expiresAt: new Date(Date.now() + LIFETIME) });
    setCookie(res, config, token);
  }
  next();
}

export function signedIn(req, res, next) {
  if (!req.user) throw new HttpError(401, 'sign_in_required', 'Sign in to continue.');
  next();
}
export const allow = (...roles) => [signedIn, (req, res, next) => {
  if (!roles.includes(req.user.role)) throw new HttpError(403, 'not_allowed', 'Your account cannot do this.');
  next();
}];

/**
 * A page on another site must not act with the visitor's cookie. Browsers send Origin with every request that changes
 * something; tools such as curl send none and hold no cookie of a visitor.
 */
export function sameSite(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const { origin, host } = req.headers;
  const known = !origin || origin === req.app.locals.config.appUrl || (URL.canParse(origin) && new URL(origin).host === host);
  if (!known) throw new HttpError(403, 'wrong_origin', 'This request came from another site.');
  next();
}
