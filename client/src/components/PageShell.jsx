import { useEffect, useRef } from 'react';
import { Link, NavLink, useNavigationType } from 'react-router';
import { AccountLink } from '@/components/AccountLink';
import { Brand } from '@/components/Brand';
import { Button } from '@/components/ui/button';
import { useCatalog } from '@/lib/hooks';

const LINKS = [['/explore', 'Workspace'], ['/learn', 'Learn'], ['/ask', 'Ask AI'], ['/compare', 'Compare'], ['/progress', 'Progress']];

/** Header and page frame for everything outside the workspace. */
export function Shell({ children }) {
  const main = useRef(null);
  const opened = useNavigationType();
  // The link that led here is gone, so keyboard and screen reader users continue from the new page, not from nowhere.
  useEffect(() => {
    if (opened !== 'POP' && document.activeElement === document.body) main.current.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 sm:h-14 md:px-8">
          <Brand className="py-2.5" />
          <AccountLink className="py-2.5 sm:order-last" />
          <nav className="-mx-1.5 flex text-sm max-sm:w-full max-sm:justify-between sm:ml-auto" aria-label="Main">
            {LINKS.map(([to, name]) => <NavLink key={to} to={to} className="px-1.5 py-2.5 text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:text-foreground aria-[current=page]:underline aria-[current=page]:decoration-primary aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8 sm:px-3">{name}</NavLink>)}
          </nav>
        </div>
      </header>
      <main ref={main} tabIndex={-1} className="outline-none mx-auto max-w-6xl px-4 pt-8 pb-16 md:px-8 md:pt-10">{children}</main>
      <footer className="mx-auto max-w-6xl px-4 pb-6 text-sm text-muted-foreground md:px-8"><Link to="/privacy" className="inline-block py-2.5 hover:text-foreground">Privacy</Link></footer>
    </div>
  );
}

/** A page that needs the anatomy catalog. `children` receives it once it has loaded. */
export function PageShell({ title, children }) {
  const { catalog, error, retry } = useCatalog();
  return (
    <Shell>
      {catalog ? children(catalog) : (
        <>
          <h1 className="text-2xl sm:text-4xl">{title}</h1>
          {error ? (
            <div className="mt-6 max-w-md space-y-3" role="alert">
              <p>The anatomy catalog did not load. <span className="text-muted-foreground">{error.message} Check your connection, then try again.</span></p>
              <Button onClick={retry}>Try again</Button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-6" role="status" aria-label="Loading the anatomy catalog">
              {[0, 1].map((i) => <div key={i} className="h-60 animate-pulse rounded-lg bg-surface" />)}
            </div>
          )}
        </>
      )}
    </Shell>
  );
}

export const Dot = ({ color }) => <span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />;
