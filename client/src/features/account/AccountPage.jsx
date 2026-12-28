import { Link, Navigate, useLocation } from 'react-router';
import { Shell } from '@/components/PageShell';
import { useTitle } from '@/lib/hooks';
import { useAccount } from '@/store/useAccount';
import { useStudy } from '@/store/useStudy';

export const TextLink = (props) => <Link className="text-foreground underline decoration-border underline-offset-4 hover:text-primary" {...props} />;

/** Narrow page with one form. */
export function FormPage({ title, intro, children }) {
  useTitle(title);
  return (
    <Shell>
      <div className="mx-auto max-w-md">
        <h1 className="text-2xl sm:text-4xl">{title}</h1>
        {intro && <p className="mt-3 text-muted-foreground">{intro}</p>}
        <div className="mt-7">{children}</div>
      </div>
    </Shell>
  );
}

/** Sign-in and registration: once signed in, goes back to the page that led here. */
export function EntryPage(props) {
  const user = useAccount((s) => s.user);
  const { state } = useLocation();
  if (user) return <Navigate to={state?.from ?? '/progress'} replace />;
  return <FormPage {...props} />;
}

/** Tells the reader beforehand that what they did without an account will join it. */
export function CarryOver() {
  const some = useStudy((s) => !s.owner && s.days.length > 0);
  return some && <p className="text-sm text-muted-foreground">The progress saved in this browser will be added to your account.</p>;
}
