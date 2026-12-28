import { useAccount } from '@/store/useAccount';
import { useStudy } from '@/store/useStudy';

const PAUSE = 1000;
const RETRY = 30_000;

/** Keeps the account's records in step with this browser, for as long as the page is open. Returns a function that stops it. */
export function startSync() {
  const account = useAccount.getState;
  let timer;
  const later = (wait) => { clearTimeout(timer); timer = setTimeout(() => account().sync(), wait); };

  const stopStudy = useStudy.subscribe((now, before) => {
    // Another tab signed in or out.
    if (now.owner !== before.owner && now.owner !== (account().user?.id ?? null)) account().refresh();
    else if (now.outbox.length > before.outbox.length) later(PAUSE);
  });
  // Without an account there is nothing to keep in step, so a server that is away is not asked again.
  const catchUp = () => { if (account().user) account().sync(); else if (account().offline && useStudy.getState().owner) account().refresh(); };
  const retry = setInterval(() => { if (account().unsaved || account().offline) catchUp(); }, RETRY);
  // Coming back may follow work on another device. Leaving may be the last chance to send.
  const visibility = () => {
    if (document.visibilityState === 'visible') catchUp();
    else if (useStudy.getState().outbox.length) account().sync({ keepalive: true });
  };
  window.addEventListener('online', catchUp);
  document.addEventListener('visibilitychange', visibility);
  account().refresh();

  return () => {
    clearTimeout(timer);
    clearInterval(retry);
    stopStudy();
    window.removeEventListener('online', catchUp);
    document.removeEventListener('visibilitychange', visibility);
  };
}
