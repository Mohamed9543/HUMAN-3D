import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Field, Form, NewPasswordField } from '@/components/Form';
import { Shell } from '@/components/PageShell';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useTitle } from '@/lib/hooks';
import { ROLES, seesResults, useAccount } from '@/store/useAccount';

const Section = ({ title, children }) => (
  <section className="grid gap-x-12 gap-y-4 border-t py-8 md:grid-cols-[14rem_minmax(0,28rem)]" aria-label={title}>
    <h2 className="text-xl">{title}</h2>
    <div>{children}</div>
  </section>
);

export default function Account() {
  useTitle('Your account');
  const { user, ready, offline } = useAccount();
  if (!ready) return <Shell><p role="status" className="text-muted-foreground">Opening your account…</p></Shell>;
  if (!user && offline) {
    return (
      <Shell>
        <h1 className="text-2xl sm:text-4xl">Your account</h1>
        <p className="mt-3 text-muted-foreground" role="alert">The account server could not be reached.</p>
        <Button className="mt-5" onClick={() => useAccount.getState().refresh()}>Try again</Button>
      </Shell>
    );
  }
  if (!user) return <Navigate to="/sign-in" replace state={{ from: '/account' }} />;
  return (
    <Shell>
      <h1 className="text-2xl sm:text-4xl">Your account</h1>
      <p className="mt-2 mb-8 text-muted-foreground"><span className="break-all">{user.email}</span>, {ROLES[user.role]}</p>
      {seesResults(user) && (
        <Section title="For educators">
          <p className="text-muted-foreground">{user.role === 'SUPER_ADMIN' ? 'Quiz results, accounts and roles.' : 'Quiz results over all accounts, without names.'}</p>
          <Button asChild variant="secondary" size="lg" className="mt-4"><Link to="/admin">{user.role === 'SUPER_ADMIN' ? 'Open administration' : 'Open results'}</Link></Button>
        </Section>
      )}
      <Section title="Name"><Rename user={user} /></Section>
      <Section title="Password"><ChangePassword user={user} /></Section>
      <Section title="Sign out"><SignOut /></Section>
      <Section title="Delete account"><Delete user={user} /></Section>
    </Shell>
  );
}

const Done = ({ children }) => <p role="status" className="mt-3 text-sm text-success empty:hidden">{children}</p>;

function Rename({ user }) {
  const [saved, setSaved] = useState(false);
  return (
    <>
      <Form action={async ({ name }) => { setSaved(false); await useAccount.getState().rename(name); setSaved(true); }} submit="Save name">
        <Field label="Name" name="name" defaultValue={user.name} autoComplete="name" maxLength={80} />
      </Form>
      <Done>{saved && 'Your name has been saved.'}</Done>
    </>
  );
}

function ChangePassword({ user }) {
  const [round, setRound] = useState(0);
  return (
    <>
      <Form key={round} action={async (values) => { await useAccount.getState().changePassword(values); setRound(round + 1); }} submit="Change password">
        <input type="text" hidden autoComplete="username" value={user.email} readOnly />
        <Field label="Current password" name="password" type="password" autoComplete="current-password" />
        <NewPasswordField label="New password" name="newPassword" />
      </Form>
      <Done>{round > 0 && 'Your password has been changed. Other devices have been signed out.'}</Done>
    </>
  );
}

function SignOut() {
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const leave = async (options) => {
    setBusy(true);
    try { await useAccount.getState().signOut(options); navigate('/'); } catch (e) { setError(e); setBusy(false); }
  };
  return (
    <>
      <p className="text-muted-foreground">Your progress stays in your account and is removed from this browser.</p>
      {error && <p role="alert" className="mt-3 text-sm">{error.message}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="lg" variant="secondary" disabled={busy} onClick={() => leave()}>{error ? 'Try again' : 'Sign out'}</Button>
        {error && <Button size="lg" variant="outline" disabled={busy} onClick={() => leave({ force: true })}>Sign out anyway</Button>}
      </div>
    </>
  );
}

function Delete({ user }) {
  const navigate = useNavigate();
  return (
    <>
      <p className="text-muted-foreground">Removes your account, progress, scores and bookmarks for good.</p>
      <Dialog>
        <DialogTrigger asChild><Button size="lg" variant="outline" className="mt-4">Delete my account</Button></DialogTrigger>
        <DialogContent>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>Everything saved in it is erased, on every device. It cannot be undone.</DialogDescription>
          <Form action={async ({ password }) => { await useAccount.getState().deleteAccount(password); navigate('/'); }} submit="Delete everything" variant="destructive">
            <input type="text" hidden autoComplete="username" value={user.email} readOnly />
            <Field label="Your password" name="password" type="password" autoComplete="current-password" />
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
