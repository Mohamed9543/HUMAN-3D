import { createHash } from 'node:crypto';
import { ipKeyGenerator } from 'express-rate-limit';
import { SITE } from '../client/src/data/site.js';

// Checks a published site from the outside: npm run check:deploy -- https://human3d.example
// It only reads, creates no account, and needs no password.
const site = process.argv[2] && URL.canParse(process.argv[2]) && new URL(process.argv[2]).origin;
if (!site) {
  console.error('Usage: npm run check:deploy -- https://your-site.example');
  process.exit(1);
}
const https = site.startsWith('https:');
const get = (path, options) => fetch(site + path, { redirect: 'manual', signal: AbortSignal.timeout(90_000), ...options });
/** The mark the rate limiter gives a visitor. It is sent with every answer of the API. */
const markOf = (ip) => Buffer.from(createHash('sha256').update(ipKeyGenerator(ip)).digest('hex').slice(0, 12)).toString('base64');

let failed = 0;
async function check(name, run) {
  try {
    const problem = await run();
    if (problem) failed += 1;
    console.log(`${problem ? 'FAIL' : 'ok  '}  ${name}${problem ? `\n      ${problem}` : ''}`);
  } catch (e) {
    failed += 1;
    console.log(`FAIL  ${name}\n      ${e.cause?.message ?? e.message}`);
  }
}

await check('the page opens, with its security headers', async () => {
  const res = await get('/');
  if (res.status !== 200) return `status ${res.status}`;
  const missing = ['content-security-policy', 'x-content-type-options', ...(https ? ['strict-transport-security'] : [])].filter((h) => !res.headers.has(h));
  return missing.length ? `missing: ${missing.join(', ')}. Is APP_URL an https address?` : null;
});
if (https) await check('http leads to https', async () => {
  const res = await fetch(site.replace('https:', 'http:'), { redirect: 'manual' });
  return [301, 302, 307, 308].includes(res.status) && res.headers.get('location')?.startsWith('https:') ? null : `status ${res.status}`;
});
await check('the database is connected and holds the anatomy', async () => {
  if (!(await (await get('/api/health')).json()).ready) return 'the server does not reach MongoDB';
  const { items } = await (await get('/api/anatomy/systems')).json();
  return items?.length === 12 ? null : `${items?.length ?? 'no'} systems instead of 12`;
});
await check('the 3D models are sent compressed', async () => {
  const res = await get('/models/skeletal.glb', { headers: { 'accept-encoding': 'br' } });
  await res.body?.cancel();
  return res.status !== 200 ? `status ${res.status}` : res.headers.get('content-encoding') === 'br' ? null : 'no Brotli. Did the build run client/compress.mjs?';
});
await check('a missing file is reported as missing', async () => {
  const { status } = await get('/assets/no-such-file.js');
  return status === 404 ? null : `status ${status}`;
});
await check('requests from other sites are refused', async () => {
  const { status } = await get('/api/auth/logout', { method: 'POST', headers: { origin: 'https://other-site.example' } });
  return status === 403 ? null : `status ${status}`;
});
await check('visitors are told apart, and cannot pretend to be someone else (TRUST_PROXY)', async () => {
  const invented = [1, 2, 3, 4, 5].map((n) => `198.51.100.${n}`);
  const res = await get('/api/auth/me', { headers: { 'x-forwarded-for': invented.join(', ') } });
  const mark = res.headers.get('ratelimit-policy')?.match(/pk=:([^:]+):/)?.[1];
  if (!mark) return `the API sent no rate limit (status ${res.status})`;
  const taken = invented.findIndex((ip) => markOf(ip) === mark);
  if (taken >= 0) return `too high: the server believed an invented address. Lower TRUST_PROXY by ${invented.length - taken}.`;
  // Cloudflare, which Render uses, tells every visitor the address it sees.
  const own = (await (await get('/cdn-cgi/trace')).text()).match(/^ip=(.+)$/m)?.[1];
  if (!own) return 'no invented address was believed, but this host does not say which address is yours, so check in its log that visitors have different ones';
  return markOf(own) === mark ? null : 'too low: the server sees a proxy, not you, so all visitors share one limit. Raise TRUST_PROXY by 1 and check again.';
});

await check('the privacy notice names who runs the site', async () => (SITE.operator && SITE.contact ? null : 'fill in operator and contact in client/src/data/site.js, then publish again'));

console.log(failed ? `\n${failed} to fix.` : '\nReady.');
process.exitCode = failed ? 1 : 0;
