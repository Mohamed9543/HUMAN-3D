import { z } from 'zod';

/** An error whose message is safe to show. Anything else becomes a plain 500. */
export class HttpError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    Object.assign(this, { status, code, fields });
  }
}
export const notFound = (what) => new HttpError(404, 'not_found', `${what} was not found.`);

/** Checks input against a schema and returns the typed result. */
export function parse(schema, value) {
  const result = schema.safeParse(value ?? {});
  if (result.success) return result.data;
  const fields = {};
  for (const i of result.error.issues) fields[i.path.join('.') || 'request'] ??= i.message;
  throw new HttpError(400, 'invalid_input', 'Some of the information is missing or not valid.', fields);
}

export const page = { page: z.coerce.number().int().min(1).max(10_000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) };
/** Runs a paged query. `find` must return a fresh Mongoose query each time. */
export async function paged(find, sort, { page: n, limit }) {
  const [items, total] = await Promise.all([find().sort(sort).skip((n - 1) * limit).limit(limit).lean(), find().countDocuments()]);
  return { items, page: n, pages: Math.max(1, Math.ceil(total / limit)), total };
}

export const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Express recognises an error handler by its four arguments.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  let e = err;
  if (err.type === 'entity.too.large') e = new HttpError(413, 'too_large', 'The request is too large.');
  else if (err.type === 'entity.parse.failed') e = new HttpError(400, 'invalid_json', 'The request is not valid JSON.');
  // A missing file or an address that cannot be read. Express marks these with a 4xx status.
  else if (!(err instanceof HttpError) && err.status >= 400 && err.status < 500) e = err.status === 404 ? notFound('This address') : new HttpError(err.status, 'bad_request', 'The request is not valid.');
  if (!(e instanceof HttpError)) {
    (req.log ?? req.app.locals.logger).error({ err }, 'Unexpected error');
    e = new HttpError(500, 'server_error', 'Something went wrong on the server. Try again in a moment.');
  }
  res.status(e.status).json({ error: { code: e.code, message: e.message, ...(e.fields && { fields: e.fields }) } });
}
