import { lazy, Suspense, useEffect } from 'react';
import { createBrowserRouter, Outlet, RouterProvider, ScrollRestoration } from 'react-router';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Landing } from '@/features/landing/Landing';
import { NotFound } from '@/components/NotFound';
import { loadCatalog } from '@/lib/catalog';
import { startSync } from '@/lib/sync';

// The 3D engine is large. Asking for the catalog at the same time, not after it, shows the body sooner.
const Workspace = lazy(() => { loadCatalog().catch(() => {}); return import('@/features/workspace/Workspace'); });
const Compare = lazy(() => import('@/features/compare/Compare'));
const Ask = lazy(() => import('@/features/ask/Ask'));
const Learn = lazy(() => import('@/features/learn/Learn'));
const Quiz = lazy(() => import('@/features/learn/Quiz'));
const Cards = lazy(() => import('@/features/learn/Cards'));
const Progress = lazy(() => import('@/features/learn/Progress'));
const SignIn = lazy(() => import('@/features/account/SignIn'));
const CreateAccount = lazy(() => import('@/features/account/CreateAccount'));
const ForgotPassword = lazy(() => import('@/features/account/ForgotPassword'));
const ResetPassword = lazy(() => import('@/features/account/ResetPassword'));
const Account = lazy(() => import('@/features/account/Account'));
const Privacy = lazy(() => import('@/features/privacy/Privacy'));
const Admin = lazy(() => import('@/features/admin/Admin'));

const page = (title, opening, element) => (
  <ErrorBoundary title={title}>
    <Suspense fallback={<div className="stage grid h-dvh place-items-center text-muted-foreground" role="status">{opening}</div>}>{element}</Suspense>
  </ErrorBoundary>
);

// Pages open at the top, and going back returns to where the reader was.
const router = createBrowserRouter([{ element: <><ScrollRestoration /><Outlet /></>, children: [
  { path: '/', element: <Landing />, errorElement: <NotFound /> },
  { path: '/explore', element: page('The workspace could not start', 'Opening the workspace…', <Workspace />) },
  { path: '/compare', element: page('The comparison could not start', 'Opening the comparison…', <Compare />) },
  { path: '/ask', element: page('HUMAN AI could not start', 'Opening HUMAN AI…', <Ask />) },
  { path: '/learn', element: page('The learning center could not start', 'Opening the learning center…', <Learn />) },
  { path: '/learn/quiz/:id', element: page('The quiz could not start', 'Opening the quiz…', <Quiz />) },
  { path: '/learn/cards', element: page('The cards could not start', 'Opening the cards…', <Cards />) },
  { path: '/progress', element: page('Your progress could not be shown', 'Opening your progress…', <Progress />) },
  { path: '/sign-in', element: page('Sign-in could not start', 'Opening sign-in…', <SignIn />) },
  { path: '/create-account', element: page('The form could not start', 'Opening the form…', <CreateAccount />) },
  { path: '/forgot-password', element: page('The form could not start', 'Opening the form…', <ForgotPassword />) },
  { path: '/reset-password', element: page('The form could not start', 'Opening the form…', <ResetPassword />) },
  { path: '/account', element: page('Your account could not be shown', 'Opening your account…', <Account />) },
  { path: '/admin', element: page('This page could not be shown', 'Opening the results…', <Admin />) },
  { path: '/privacy', element: page('This page could not be shown', 'Opening the notice…', <Privacy />) },
  { path: '*', element: <NotFound /> },
] }]);

export function App() {
  useEffect(startSync, []);
  return (
    <TooltipProvider delayDuration={350}>
      <RouterProvider router={router} />
    </TooltipProvider>
  );
}
