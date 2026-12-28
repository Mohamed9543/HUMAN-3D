import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
// One of the scrypt settings OWASP recommends. They are stored with each hash, so they can be raised later.
const COST = { N: 2 ** 15, r: 8, p: 3 };
const derive = (password, salt, { N, r, p }) => scrypt(password.normalize('NFKC'), salt, 32, { N, r, p, maxmem: 256 * N * r });

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, COST);
  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64'), hash.toString('base64')].join('$');
}

const nobody = hashPassword(randomBytes(16).toString('hex'));
/** Without a stored hash it still does the work, so the time taken does not reveal whether an account exists. */
export async function checkPassword(password, stored) {
  const [, N, r, p, salt, hash] = (stored ?? await nobody).split('$');
  const expected = Buffer.from(hash, 'base64');
  const same = timingSafeEqual(await derive(password, Buffer.from(salt, 'base64'), { N: +N, r: +r, p: +p }), expected);
  return same && !!stored;
}

export const newToken = () => randomBytes(32).toString('base64url');
/** Tokens are stored as hashes: a copy of the database cannot be used to sign in. */
export const hashToken = (token) => createHash('sha256').update(token).digest('base64url');
