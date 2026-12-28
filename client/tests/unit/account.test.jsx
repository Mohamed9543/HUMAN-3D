import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import Account from '@/features/account/Account';
import CreateAccount from '@/features/account/CreateAccount';
import ForgotPassword from '@/features/account/ForgotPassword';
import ResetPassword from '@/features/account/ResetPassword';
import SignIn from '@/features/account/SignIn';
import Admin from '@/features/admin/Admin';
import { startSync } from '@/lib/sync';
import { EMPTY } from '@/lib/study-ops';
import { useAccount } from '@/store/useAccount';
import { useStudy } from '@/store/useStudy';

const ADA = { id: 'a1', name: 'Ada', email: 'ada@example.com', role: 'USER' };
const BOB = { id: 'b2', name: 'Bob', email: 'bob@example.com', role: 'USER' };
const study = () => useStudy.getState();
const account = () => useAccount.getState();
const records = (s) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, s[k]]));

/** Stands in for the API. `routes` maps "METHOD /path" to data, a [status, code, fields] error, or a function of the body. */
let calls; let routes; let down;
const reply = (status, data) => ({ ok: status < 400, status, json: async () => data });
beforeEach(() => {
  calls = []; down = false;
  routes = { 'GET /auth/me': { user: null }, 'POST /users/progress/sync': EMPTY, 'POST /auth/logout': null };
  vi.stubGlobal('fetch', async (url, { method = 'GET', body } = {}) => {
    const name = `${method} ${url.replace('/api', '')}`;
    const data = body && JSON.parse(body);
    calls.push([name, data]);
    if (down) throw new TypeError('Failed to fetch');
    const route = routes[name];
    const result = typeof route === 'function' ? await route(data) : route;
    if (Array.isArray(result)) return reply(result[0], { error: { code: result[1], message: `Message for ${result[1]}`, fields: result[2] } });
    return result === null ? reply(204) : reply(200, result);
  });
  useAccount.setState({ user: null, ready: false, offline: false, unsaved: false });
  study().release();
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const sent = () => calls.filter(([name]) => name === 'POST /users/progress/sync').flatMap(([, body]) => body.ops);

describe('progress and accounts', () => {
  it('joins what was done as a guest to the account, with nothing left out', async () => {
    study().visit('heart');
    study().toggleBookmark('heart');
    study().toggleBookmark('aorta');
    study().reachStop('digestive', 3);
    study().finishTour('skeletal');
    study().markCard('femur', false);
    study().finishQuiz('muscular', 1, 2, { q1: 'a', q2: 'b' });
    const before = records(study());
    expect(study().outbox).toEqual([]);
    routes['POST /auth/login'] = { user: ADA };
    routes['POST /users/progress/sync'] = () => EMPTY;
    // The operations alone must rebuild the same records.
    study().claim(ADA.id);
    const { applyOp } = await import('@/lib/study-ops');
    expect(records(study().outbox.reduce(applyOp, EMPTY))).toEqual(before);
  });

  it('shows the server’s records after signing in, and keeps nothing waiting', async () => {
    study().visit('heart');
    routes['POST /auth/login'] = { user: ADA };
    routes['POST /users/progress/sync'] = { ...EMPTY, explored: { heart: 5, aorta: 4 }, days: ['2026-12-01'] };
    await account().signIn({});
    await waitFor(() => expect(study().explored).toEqual({ heart: 5, aorta: 4 }));
    expect(sent()[0]).toMatchObject({ type: 'visit', id: 'heart' });
    expect(study()).toMatchObject({ owner: ADA.id, outbox: [] });
  });

  it('keeps what is done while the answer is on its way', async () => {
    let answer;
    routes['POST /auth/login'] = { user: ADA };
    routes['POST /users/progress/sync'] = () => new Promise((r) => { answer = () => r({ ...EMPTY, explored: { heart: 5 } }); });
    await account().signIn({});
    await waitFor(() => expect(answer).toBeTruthy());
    study().toggleBookmark('aorta');
    const first = answer; answer = null;
    first();
    await waitFor(() => expect(answer).toBeTruthy());
    expect(study().bookmarks.map((b) => b.id)).toEqual(['aorta']);
    expect(study().explored).toEqual({ heart: 5 });
    expect(sent().at(-1)).toMatchObject({ type: 'bookmark', id: 'aorta', on: true });
    answer();
  });

  it('never gives one account the records of another', async () => {
    useStudy.setState({ owner: BOB.id, explored: { heart: 1 }, outbox: [{ type: 'visit', id: 'heart', at: 1, day: '2026-12-01', key: 'k' }] });
    routes['POST /auth/login'] = { user: ADA };
    await account().signIn({});
    await waitFor(() => expect(calls.some(([n]) => n === 'POST /users/progress/sync')).toBe(true));
    expect(sent()).toEqual([]);
    expect(study().explored).toEqual({});
  });

  it('saves changes offline and sends them once the server is back', async () => {
    routes['GET /auth/me'] = { user: ADA };
    const stop = startSync();
    await waitFor(() => expect(study().owner).toBe(ADA.id));
    await account().sync();
    down = true;
    study().visit('heart');
    await account().sync();
    expect(account().unsaved).toBe(true);
    expect(study()).toMatchObject({ explored: { heart: expect.any(Number) }, outbox: [{ id: 'heart' }] });
    down = false;
    window.dispatchEvent(new Event('online'));
    await waitFor(() => expect(account().unsaved).toBe(false));
    expect(study().outbox).toEqual([]);
    stop();
  });

  it('sends a change on its own, shortly after it was made', async () => {
    routes['GET /auth/me'] = { user: ADA };
    const stop = startSync();
    await waitFor(() => expect(study().owner).toBe(ADA.id));
    await account().sync();
    study().visit('aorta');
    await waitFor(() => expect(sent().some((o) => o.id === 'aorta')).toBe(true), { timeout: 2500 });
    stop();
  });

  it('works without a server', async () => {
    down = true;
    const stop = startSync();
    await waitFor(() => expect(account().ready).toBe(true));
    study().visit('heart');
    expect(study().explored).toHaveProperty('heart');
    expect(calls).toHaveLength(1);
    stop();
  });

  it('sends the last changes before signing out, and warns when it cannot', async () => {
    routes['POST /auth/login'] = { user: ADA };
    await account().signIn({});
    await account().sync();
    routes['POST /users/progress/sync'] = [500, 'server_error'];
    study().visit('heart');
    await expect(account().signOut()).rejects.toThrow(/could not be saved/);
    expect(account().user).toEqual(ADA);
    await account().signOut({ force: true });
    expect(account().user).toBeNull();
    expect(study()).toMatchObject({ owner: null, explored: {}, outbox: [] });
  });
});

const open = (path, state) => {
  const router = createMemoryRouter([
    { path: '/sign-in', element: <SignIn /> }, { path: '/create-account', element: <CreateAccount /> }, { path: '/forgot-password', element: <ForgotPassword /> },
    { path: '/reset-password', element: <ResetPassword /> }, { path: '/account', element: <Account /> }, { path: '/admin', element: <Admin /> }, { path: '*', element: <p>Elsewhere</p> },
  ], { initialEntries: [{ pathname: path, state }] });
  render(<RouterProvider router={router} />);
  return router;
};

describe('account pages', () => {
  it('signs in and returns to the page that led there', async () => {
    routes['POST /auth/login'] = { user: ADA };
    const router = open('/sign-in', { from: '/learn/cards?system=skeletal' });
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'a long test password{Enter}');
    await screen.findByText('Elsewhere');
    expect(router.state.location.pathname + router.state.location.search).toBe('/learn/cards?system=skeletal');
    expect(calls[0]).toEqual(['POST /auth/login', { email: 'ada@example.com', password: 'a long test password' }]);
  });

  it('shows each problem at its field and moves there', async () => {
    routes['POST /auth/register'] = [400, 'invalid_input', { email: 'Enter a valid email address.', password: 'Use at least 10 characters.' }];
    open('/create-account');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    const email = await screen.findByRole('textbox', { name: 'Email' });
    await waitFor(() => expect(email).toHaveFocus());
    expect(email).toHaveAccessibleDescription('Enter a valid email address.');
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Use at least 10 characters.');
  });

  it('says when the server cannot be reached, and keeps what was typed', async () => {
    down = true;
    open('/sign-in');
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be reached');
    expect(screen.getByLabelText('Email')).toHaveValue('ada@example.com');
  });

  it('is honest about a server without a mail service', async () => {
    routes['POST /auth/forgot-password'] = { delivery: 'log' };
    open('/forgot-password');
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com{Enter}');
    expect(await screen.findByText(/written to the server’s log/)).toBeInTheDocument();
  });

  it('takes the reset token out of the address, and uses it', async () => {
    window.history.replaceState(null, '', '/reset-password#secret-token');
    routes['POST /auth/reset-password'] = null;
    open('/reset-password');
    expect(window.location.hash).toBe('');
    await userEvent.type(screen.getByLabelText('New password'), 'a brand new password{Enter}');
    expect(await screen.findByText(/Your password has been changed/)).toBeInTheDocument();
    expect(calls[0]).toEqual(['POST /auth/reset-password', { token: 'secret-token', password: 'a brand new password' }]);
  });

  it('sends a visitor without an account to sign in, and hides results from readers', async () => {
    useAccount.setState({ ready: true });
    open('/account');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    act(() => useAccount.setState({ user: ADA }));
    await screen.findByRole('heading', { name: 'Your account' });
    expect(screen.queryByText('For educators')).toBeNull();
  });

  it('shows results to an educator, without the accounts', async () => {
    useAccount.setState({ ready: true, user: { ...ADA, role: 'EDUCATOR' } });
    routes['GET /analytics/overview'] = { accounts: 3, activeThisWeek: 2, attempts: 1, quizzes: [{ id: 'mixed', title: 'A bit of everything', attempts: 1, readers: 1, average: 0.75 }], missed: [] };
    open('/admin');
    expect(await screen.findByTestId('averages')).toHaveTextContent('75%');
    expect(screen.queryByRole('heading', { name: 'Accounts' })).toBeNull();
    expect(calls.map(([n]) => n)).toEqual(['GET /analytics/overview']);
  });

  it('asks before it disables an account or names an administrator', async () => {
    useAccount.setState({ ready: true, user: { ...ADA, role: 'SUPER_ADMIN' } });
    routes['GET /analytics/overview'] = { accounts: 2, activeThisWeek: 0, attempts: 0, quizzes: [], missed: [] };
    routes['GET /admin/users?page=1'] = { items: [{ ...BOB, disabled: false, createdAt: '2026-12-01T10:00:00Z' }], page: 1, pages: 1, total: 1 };
    routes['GET /admin/activity?limit=10&page=1'] = { items: [], page: 1, pages: 1, total: 0 };
    routes['PATCH /admin/users/b2'] = { user: BOB };
    open('/admin');
    await userEvent.click(await screen.findByRole('button', { name: 'Disable Bob' }));
    expect(calls.some(([n]) => n.startsWith('PATCH'))).toBe(false);
    await userEvent.click(await screen.findByRole('button', { name: 'Disable account' }));
    await waitFor(() => expect(calls).toContainEqual(['PATCH /admin/users/b2', { disabled: true }]));
    await userEvent.selectOptions(screen.getByLabelText('Role of Bob'), 'EDUCATOR');
    await waitFor(() => expect(calls).toContainEqual(['PATCH /admin/users/b2', { role: 'EDUCATOR' }]));
  });
});
