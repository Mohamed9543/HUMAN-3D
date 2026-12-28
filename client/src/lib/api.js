/** What went wrong, in words that can be shown. `status` is 0 when the server did not answer. */
export class ApiError extends Error {
  constructor(message, { status = 0, code = 'unreachable', fields = {} } = {}) {
    super(message);
    Object.assign(this, { status, code, fields });
  }
}

export async function api(path, { method = 'GET', body, keepalive } = {}) {
  let res;
  let data = null;
  try {
    res = await fetch(`/api${path}`, { method, keepalive, ...(body && { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }) });
    if (res.status !== 204) data = await res.json();
  } catch { /* no connection, or an answer that did not come from the API */ }
  if (res?.ok && (data || res.status === 204)) return data;
  if (!data?.error) throw new ApiError('The account server could not be reached. Try again in a moment.');
  throw new ApiError(data.error.message, { status: res.status, ...data.error });
}
