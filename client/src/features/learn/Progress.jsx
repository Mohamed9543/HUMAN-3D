import { Link } from 'react-router';
import { BookmarkX } from 'lucide-react';
import { Dot, PageShell } from '@/components/PageShell';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { MIXED, QUIZZES } from '@/data/quizzes';
import { TOURS } from '@/data/tours';
import { exploreLink } from '@/lib/catalog';
import { useTitle } from '@/lib/hooks';
import { bestOf, nextTour, recentOf, streakOf, systemProgress, tourLink, whenOf } from '@/lib/study';
import { useAccount } from '@/store/useAccount';
import { canSave, useStudy } from '@/store/useStudy';

export default function Progress() {
  useTitle('Your progress');
  return <PageShell title="Your progress">{(catalog) => <Dashboard catalog={catalog} />}</PageShell>;
}

function Dashboard({ catalog }) {
  const study = useStudy();
  const next = nextTour(study.tours);
  return (
    <>
      <h1 className="text-2xl sm:text-4xl">Your progress</h1>
      <Where />
      {study.days.length === 0 ? (
        <div className="mt-8 rounded-xl bg-surface p-5 sm:p-7" data-testid="empty">
          <h2 className="text-xl">Nothing here yet</h2>
          <p className="mt-2 max-w-prose text-muted-foreground">Structures you open, tours, quiz scores and bookmarks will appear here. A good first step is “{next.title}”, a tour of {next.stops.length} stops.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild size="lg"><Link to={tourLink(next)}>Start the tour</Link></Button>
            <Button asChild size="lg" variant="secondary"><Link to="/learn">Learning center</Link></Button>
          </div>
        </div>
      ) : <Records catalog={catalog} study={study} />}
    </>
  );
}

const TextLink = ({ to, children }) => <Link to={to} state={{ from: '/progress' }} className="text-foreground underline decoration-border underline-offset-4 hover:text-primary">{children}</Link>;

/** Says where the records are kept, and what is wrong when they are not being saved. */
function Where() {
  const { user, ready, offline, unsaved } = useAccount();
  const owner = useStudy((s) => s.owner);
  let text = null;
  if (user && unsaved) text = 'Your latest changes are kept in this browser. They will be saved to your account as soon as the server answers.';
  else if (user) text = 'Saved to your account, so it is the same on every device where you sign in.';
  else if (ready && owner && offline) text = 'The account server cannot be reached. Changes are kept in this browser until it answers.';
  else if (ready && owner) text = <>You have been signed out. <TextLink to="/sign-in">Sign in again</TextLink> to save your latest changes to your account.</>;
  else if (ready && !canSave) text = <>This browser blocks saving, so your progress lasts only until you close the page. <TextLink to="/create-account">Create an account</TextLink> to keep it.</>;
  else if (ready) text = <>Saved in this browser only, and clearing the browser’s data removes it. <TextLink to="/create-account">Create an account</TextLink> to have it on every device.</>;
  return <p className="mt-2 min-h-12 max-w-prose text-muted-foreground" role="status">{text}</p>;
}

function Records({ catalog, study }) {
  const user = useAccount((s) => s.user);
  const systems = systemProgress(catalog, study.explored);
  const streak = streakOf(study.days);
  const bookmarks = study.bookmarks.map((b) => catalog.get(b.id)).filter(Boolean);
  const taken = [MIXED, ...QUIZZES].map((quiz) => ({ quiz, best: bestOf(study.attempts, quiz.id), tries: study.attempts.filter((a) => a.quiz === quiz.id) })).filter((q) => q.best);
  const stats = [
    ['Structures opened', Object.keys(study.explored).filter((id) => catalog.get(id)).length],
    ['Systems completed', `${systems.filter((s) => s.done === s.total).length} of ${systems.length}`],
    ['Tours finished', `${TOURS.filter((t) => study.tours[t.id]?.done).length} of ${TOURS.length}`],
    ['Quizzes taken', study.attempts.length],
    ['Days in a row', streak],
  ];
  return (
    <>
      <dl className="mt-7 grid grid-cols-2 gap-y-5 border-y py-5 sm:grid-cols-3 lg:grid-cols-5" data-testid="stats">
        {stats.map(([name, value]) => (
          <div key={name} className="flex flex-col-reverse justify-end"><dt className="text-sm text-muted-foreground">{name}</dt><dd className="text-2xl font-semibold tabular-nums [font-stretch:112%]">{value}</dd></div>
        ))}
      </dl>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="by-system">
          <h2 id="by-system" className="text-xl">Systems</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">A system is complete once you have opened each of its main structures.</p>
          <ul className="mt-3 border-t">
            {systems.map(({ system, units, done, total }) => {
              const missing = units.find((u) => !u.opened)?.unit;
              return (
                <li key={system.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 border-b py-3">
                  <Link to={`/explore?system=${system.id}`} className="flex items-center gap-2.5 font-medium hover:text-primary"><Dot color={system.color} />{system.short}</Link>
                  <span className="text-sm text-muted-foreground tabular-nums">{done} of {total}</span>
                  <span className="col-span-2 mt-2 flex gap-1" aria-hidden="true">{units.map(({ unit, opened }) => <span key={unit.id} className="h-1.5 flex-1 rounded-full bg-raised" style={opened ? { background: system.color } : undefined} />)}</span>
                  {done > 0 && missing && <Link to={exploreLink(missing.id)} className="col-span-2 mt-1 w-fit py-1 text-sm text-muted-foreground hover:text-primary">Next: {missing.name}</Link>}
                </li>
              );
            })}
          </ul>
        </section>

        <div className="space-y-10">
          <section aria-labelledby="bookmarks">
            <h2 id="bookmarks" className="text-xl">Bookmarks</h2>
            {bookmarks.length ? (
              <ul className="mt-3 border-t" data-testid="bookmarks">
                {bookmarks.map((u) => (
                  <li key={u.id} className="flex items-center gap-2 border-b py-1">
                    <Link to={exploreLink(u.id)} className="min-w-0 flex-1 py-2 hover:text-primary">{u.name}</Link>
                    <Button size="icon-lg" variant="ghost" onClick={() => study.toggleBookmark(u.id)} aria-label={`Remove the bookmark on ${u.name}`} title="Remove"><BookmarkX /></Button>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-muted-foreground">None yet. Open a structure and choose the bookmark next to its name.</p>}
          </section>

          <section aria-labelledby="scores">
            <h2 id="scores" className="text-xl">Quiz scores</h2>
            {taken.length ? (
              <table className="mt-3 w-full border-t text-left" data-testid="scores">
                <thead><tr className="border-b text-[13px] text-muted-foreground"><th className="py-2 font-normal">Quiz</th><th className="py-2 text-right font-normal">Last</th><th className="py-2 pl-4 text-right font-normal">Best</th></tr></thead>
                <tbody>
                  {taken.map(({ quiz, best, tries }) => (
                    <tr key={quiz.id} className="border-b tabular-nums">
                      <th scope="row" className="py-2.5 font-normal"><Link to={`/learn/quiz/${quiz.id}`} className="hover:text-primary">{quiz.title}</Link></th>
                      <td className="py-2.5 text-right whitespace-nowrap text-muted-foreground">{tries[0].score} of {tries[0].total}</td>
                      <td className="py-2.5 pl-4 text-right whitespace-nowrap">{best.score} of {best.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="mt-2 text-muted-foreground">No quiz taken yet. <Link to="/learn" className="text-foreground underline decoration-border underline-offset-4 hover:text-primary">Choose one</Link>.</p>}
          </section>

          <section aria-labelledby="recent">
            <h2 id="recent" className="text-xl">Recent activity</h2>
            <ul className="mt-3 border-t">
              {recentOf(catalog, study).map((e) => (
                <li key={`${e.verb}${e.to}${e.at}`} className="flex items-baseline justify-between gap-4 border-b py-2.5">
                  <span className="min-w-0"><span className="text-muted-foreground">{e.verb}</span> <Link to={e.to} className="hover:text-primary">{e.name}</Link></span>
                  <span className="shrink-0 text-[13px] text-muted-foreground">{whenOf(e.at)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <Dialog>
        <DialogTrigger asChild><Button variant="outline" className="mt-12">Erase my progress</Button></DialogTrigger>
        <DialogContent>
          <DialogTitle>Erase your progress?</DialogTitle>
          <DialogDescription>This removes your opened structures, tours, scores, cards and bookmarks {user ? 'from your account, on every device' : 'from this browser'}. It cannot be undone.</DialogDescription>
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild><Button variant="secondary">Keep it</Button></DialogClose>
            <DialogClose asChild><Button variant="destructive" onClick={study.owner && !user ? study.release : study.clear}>Erase everything</Button></DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
