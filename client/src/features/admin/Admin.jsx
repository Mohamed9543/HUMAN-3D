import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Shell } from '@/components/PageShell';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { exploreLink } from '@/lib/catalog';
import { useTitle } from '@/lib/hooks';
import { whenOf } from '@/lib/study';
import { ROLES, seesResults, useAccount } from '@/store/useAccount';

/** { data, error, reload } for one address of the API. Keeps the old data on screen while the next loads. A new `version` loads again. */
function useApi(path, version) {
  const [state, setState] = useState({ data: null, error: null });
  const [round, setRound] = useState(0);
  useEffect(() => {
    let live = true;
    api(path).then((data) => live && setState({ data, error: null }), (error) => live && setState({ data: null, error }));
    return () => { live = false; };
  }, [path, round, version]);
  return { ...state, reload: useCallback(() => setRound((n) => n + 1), []) };
}

const Loaded = ({ from: { data, error, reload }, children }) => {
  if (error) return <div role="alert" className="mt-4 space-y-3"><p>{error.message}</p><Button variant="secondary" onClick={reload}>Try again</Button></div>;
  return data ? children(data) : <div role="status" aria-label="Loading" className="mt-4 h-40 animate-pulse rounded-lg bg-surface" />;
};

function Pages({ data, onPage }) {
  if (data.pages === 1) return null;
  return (
    <div className="mt-4 flex items-center gap-3 text-sm text-muted-foreground">
      <Button variant="secondary" disabled={data.page === 1} onClick={() => onPage(data.page - 1)}>Previous</Button>
      <span className="tabular-nums">Page {data.page} of {data.pages}</span>
      <Button variant="secondary" disabled={data.page === data.pages} onClick={() => onPage(data.page + 1)}>Next</Button>
    </div>
  );
}

export default function Admin() {
  const { user, ready } = useAccount();
  const admin = user?.role === 'SUPER_ADMIN';
  const [changes, setChanges] = useState(0);
  const title = admin ? 'Administration' : 'Results';
  useTitle(title);
  if (!ready) return <Shell><p role="status" className="text-muted-foreground">Opening the results…</p></Shell>;
  if (!user) return <Navigate to="/sign-in" replace state={{ from: '/admin' }} />;
  if (!seesResults(user)) {
    return (
      <Shell>
        <h1 className="text-2xl sm:text-4xl">This page is for educators</h1>
        <p className="mt-3 text-muted-foreground">An administrator can change the role of your account.</p>
        <Button asChild className="mt-6"><Link to="/progress">Go to your progress</Link></Button>
      </Shell>
    );
  }
  return (
    <Shell>
      <h1 className="text-2xl sm:text-4xl">{title}</h1>
      <Results />
      {admin && <Accounts self={user.id} onChange={() => setChanges((n) => n + 1)} />}
      {admin && <Events changes={changes} />}
    </Shell>
  );
}

const percent = (share) => `${Math.round(share * 100)}%`;
const th = 'py-2 font-normal';

function Results() {
  const overview = useApi('/analytics/overview');
  return (
    <section aria-labelledby="results">
      <h2 id="results" className="sr-only">Results</h2>
      <p className="mt-2 max-w-prose text-muted-foreground">Totals over all accounts, without names. Scores made without an account are counted once their owner signs in.</p>
      <Loaded from={overview}>{({ accounts, activeThisWeek, attempts, quizzes, missed }) => (
        <>
          <dl className="mt-6 grid grid-cols-3 gap-4 border-y py-5" data-testid="totals">
            {[['Accounts', accounts], ['Active this week', activeThisWeek], ['Quizzes taken', attempts]].map(([name, value]) => (
              <div key={name} className="flex flex-col-reverse justify-end"><dt className="text-sm text-muted-foreground">{name}</dt><dd className="text-2xl font-semibold tabular-nums [font-stretch:112%]">{value}</dd></div>
            ))}
          </dl>
          {attempts === 0 ? <p className="mt-6 text-muted-foreground">No quiz has been taken yet. Averages and difficult questions will appear here.</p> : (
            <div className="mt-8 grid gap-10 lg:grid-cols-2">
              <div>
                <h3 className="text-lg">Average by quiz</h3>
                <table className="mt-2 w-full border-t text-left tabular-nums" data-testid="averages">
                  <thead><tr className="border-b text-[13px] text-muted-foreground"><th className={th}>Quiz</th><th className={`${th} text-right`}>Taken</th><th className={`${th} text-right`}>Right answers</th></tr></thead>
                  <tbody>{quizzes.map((q) => <tr key={q.id} className="border-b"><th scope="row" className="py-2.5 font-normal">{q.title ?? q.id}</th><td className="text-right">{q.attempts}</td><td className="text-right">{percent(q.average)}</td></tr>)}</tbody>
                </table>
              </div>
              <div>
                <h3 className="text-lg">Most often missed</h3>
                {missed.length === 0 ? <p className="mt-2 text-muted-foreground">Every question was answered correctly so far.</p> : (
                  <ul className="mt-2 border-t">
                    {missed.map((q) => (
                      <li key={q.id} className="flex items-baseline justify-between gap-4 border-b py-2.5">
                        <span className="min-w-0">{q.structure ? <Link to={exploreLink(q.structure)} className="hover:text-primary">{q.prompt}</Link> : q.prompt ?? q.id}{q.detail && <span className="block text-sm text-muted-foreground">{q.detail}</span>}</span>
                        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{q.missed} of {q.asked}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </>
      )}</Loaded>
    </section>
  );
}

function Accounts({ self, onChange }) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState({ q: '', page: 1 });
  const [pending, setPending] = useState(null); // change waiting for confirmation
  const [failure, setFailure] = useState(null);
  const people = useApi(`/admin/users?page=${search.page}${search.q ? `&q=${encodeURIComponent(search.q)}` : ''}`);
  const change = async (person, body) => {
    setFailure(null);
    try { await api(`/admin/users/${person.id}`, { method: 'PATCH', body }); } catch (e) { setFailure(e.message); }
    people.reload();
    onChange();
  };
  const ask = (person, body, title, text, action) => setPending({ person, body, title, text, action });
  return (
    <section aria-labelledby="accounts" className="mt-14">
      <h2 id="accounts" className="text-xl">Accounts</h2>
      <form className="mt-3 flex max-w-md gap-2" role="search" onSubmit={(e) => { e.preventDefault(); setSearch({ q: query.trim(), page: 1 }); }}>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Name or email" placeholder="Name or email" className="h-10 min-w-0 flex-1 rounded-md border border-input bg-surface px-3 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" />
        <Button type="submit" size="lg" variant="secondary">Search</Button>
      </form>
      {failure && <p role="alert" className="mt-3 text-sm text-destructive">{failure}</p>}
      <Loaded from={people}>{(data) => (
        <>
          {data.items.length === 0 && <p className="mt-4 text-muted-foreground">No account matches “{search.q}”.</p>}
          <ul className="mt-4 border-t empty:hidden" data-testid="accounts">
            {data.items.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b py-3">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="truncate font-medium">{u.name}{u.disabled && <span className="ml-2 text-sm font-normal text-warning">Disabled</span>}</p>
                  <p className="truncate text-sm text-muted-foreground">{u.email}, joined {whenOf(Date.parse(u.createdAt)).replace(/^(Today|Yesterday)$/, (d) => d.toLowerCase())}</p>
                </div>
                {u.id === self ? <p className="text-sm text-muted-foreground">{ROLES[u.role]}, this is you</p> : (
                  <div className="flex gap-2">
                    <select
                      value={u.role} aria-label={`Role of ${u.name}`} className="h-10 rounded-md border border-input bg-surface px-2 text-sm"
                      onChange={(e) => (e.target.value === 'SUPER_ADMIN'
                        ? ask(u, { role: 'SUPER_ADMIN' }, `Make ${u.name} an administrator?`, 'They will see every account, change roles and disable accounts, including yours.', 'Make administrator')
                        : change(u, { role: e.target.value }))}
                    >
                      {Object.entries(ROLES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                    </select>
                    {u.disabled
                      ? <Button size="lg" variant="secondary" onClick={() => change(u, { disabled: false })} aria-label={`Enable ${u.name}`}>Enable</Button>
                      : <Button size="lg" variant="outline" onClick={() => ask(u, { disabled: true }, `Disable ${u.name}?`, 'They are signed out everywhere and cannot sign in until you enable the account again. Their progress is kept.', 'Disable account')} aria-label={`Disable ${u.name}`}>Disable</Button>}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <Pages data={data} onPage={(page) => setSearch({ ...search, page })} />
        </>
      )}</Loaded>
      <Dialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent>
          <DialogTitle>{pending?.title}</DialogTitle>
          <DialogDescription>{pending?.text}</DialogDescription>
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
            <Button variant={pending?.body.disabled ? 'destructive' : 'default'} onClick={() => { change(pending.person, pending.body); setPending(null); }}>{pending?.action}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

const ACTIONS = {
  registered: 'created an account', 'signed-in': 'signed in', 'password-changed': 'changed their password', 'password-reset': 'reset their password by email',
  'role-changed': 'got a new role', disabled: 'was disabled', enabled: 'was enabled again',
};
const roleNames = (text) => text.replace(/[A-Z_]{4,}/g, (r) => ROLES[r] ?? r);

function Events({ changes }) {
  const [page, setPage] = useState(1);
  const events = useApi(`/admin/activity?limit=10&page=${page}`, changes);
  return (
    <section aria-labelledby="events" className="mt-14">
      <h2 id="events" className="text-xl">Account events</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">Kept for one year.</p>
      <Loaded from={events}>{(data) => (
        <>
          <ul className="mt-3 border-t">
            {data.items.map((e) => (
              <li key={e.id} className="flex items-baseline justify-between gap-4 border-b py-2.5">
                <span className="min-w-0">{e.user?.name ?? 'A deleted account'} <span className="text-muted-foreground">{ACTIONS[e.action] ?? e.action}{e.detail && `: ${roleNames(e.detail)}`}{e.actor && e.actor.id !== e.user?.id && `, by ${e.actor.name}`}</span></span>
                <time dateTime={e.at} title={new Date(e.at).toLocaleString('en')} className="shrink-0 text-[13px] text-muted-foreground">{whenOf(Date.parse(e.at))}</time>
              </li>
            ))}
          </ul>
          <Pages data={data} onPage={setPage} />
        </>
      )}</Loaded>
    </section>
  );
}
