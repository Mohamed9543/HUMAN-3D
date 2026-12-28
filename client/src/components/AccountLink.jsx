import { Link, useLocation } from 'react-router';
import { CircleUserRound } from 'lucide-react';
import { useAccount } from '@/store/useAccount';

/** Leads to the account, or to sign-in and back. Takes the same room while it is not known yet who is signed in. */
export function AccountLink({ icon = false, className = '' }) {
  const { user, ready } = useAccount();
  const { pathname, search } = useLocation();
  const label = user ? 'Account' : 'Sign in';
  const link = `inline-flex items-center text-sm text-muted-foreground transition-colors hover:text-foreground ${ready ? '' : 'invisible'} ${className}`;
  const from = ['/', '/sign-in', '/create-account', '/forgot-password', '/reset-password'].includes(pathname) ? undefined : pathname + search;
  return (
    <Link to={user ? '/account' : '/sign-in'} state={user ? undefined : { from }} className={link} {...(icon && { 'aria-label': label, title: label })}>
      {icon ? <CircleUserRound className="size-5" /> : label}
    </Link>
  );
}
