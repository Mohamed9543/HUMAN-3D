import { useState } from 'react';
import { Link } from 'react-router';
import { Shuffle } from 'lucide-react';
import { Dot, PageShell } from '@/components/PageShell';
import { Button } from '@/components/ui/button';
import { MIXED, QUIZZES } from '@/data/quizzes';
import { systemById } from '@/data/systems';
import { TOURS } from '@/data/tours';
import { exploreLink } from '@/lib/catalog';
import { useTitle } from '@/lib/hooks';
import { shuffle } from '@/lib/quiz';
import { bestOf, cardsOf, nextTour, systemProgress, tourLink } from '@/lib/study';
import { useStudy } from '@/store/useStudy';

export default function Learn() {
  useTitle('Learning center');
  return <PageShell title="Learning center">{(catalog) => <Center catalog={catalog} />}</PageShell>;
}

function Center({ catalog }) {
  const study = useStudy();
  const next = nextTour(study.tours);
  const begun = study.tours[next.id];
  return (
    <>
      <h1 className="text-2xl sm:text-4xl">Learning center</h1>
      <div className="mt-6 grid gap-6 rounded-xl bg-surface p-5 sm:p-7 lg:grid-cols-[1.4fr_1fr] lg:gap-12">
        <div>
          <h2 className="text-xl sm:text-2xl">{next.title}</h2>
          <p className="mt-2 max-w-prose text-muted-foreground">{next.intro}</p>
          <Button asChild size="lg" className="mt-5"><Link to={tourLink(next, begun)}>{begun && !begun.done ? `Continue at stop ${begun.step + 1}` : 'Start this tour'}</Link></Button>
        </div>
        <Discover catalog={catalog} explored={study.explored} />
      </div>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="tours">
          <h2 id="tours" className="text-xl">Guided tours</h2>
          <ul className="mt-3 border-t">
            {TOURS.map((t) => (
              <li key={t.id} className="border-b">
                <Link to={tourLink(t, study.tours[t.id])} className="group grid grid-cols-[1fr_auto] gap-x-4 py-4">
                  <span className="flex items-center gap-2.5 text-lg font-semibold [font-stretch:110%] group-hover:text-primary"><Dot color={systemById[t.system].color} />{t.title}</span>
                  <span className="text-sm text-muted-foreground tabular-nums">{stateOf(t, study.tours[t.id])}</span>
                  <span className="col-span-2 mt-0.5">{t.goal}</span>
                  <span className="col-span-2 mt-1 text-sm text-muted-foreground">{t.stops.map((s) => catalog.resolve(s.key).name.replace(/^(left|right) (?!lung)/i, '')).map((n, i) => (i ? n.toLowerCase() : n[0].toUpperCase() + n.slice(1))).join(', ')}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="quizzes">
          <h2 id="quizzes" className="text-xl">Quizzes</h2>
          <ul className="mt-3 border-t">
            {[MIXED, ...QUIZZES].map((q) => {
              const best = bestOf(study.attempts, q.id);
              return (
                <li key={q.id} className="border-b">
                  <Link to={`/learn/quiz/${q.id}`} className="flex items-baseline justify-between gap-4 py-3 hover:text-primary">
                    <span className="font-medium">{q.title}</span>
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{best ? `Best ${best.score} of ${best.total}` : `${q.size ?? q.questions.length} questions`}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="mt-12" aria-labelledby="systems">
        <h2 id="systems" className="text-xl">System by system</h2>
        <p className="mt-1.5 text-muted-foreground">Read the overview beside the model, then test yourself with cards.</p>
        <ul className="mt-4 grid border-t md:grid-cols-2 md:gap-x-12">
          {systemProgress(catalog, study.explored).map(({ system, done, total }) => {
            const cards = cardsOf(catalog, system.id);
            const known = cards.filter((u) => study.cards[u.contentKey]).length;
            return (
              <li key={system.id} className="flex items-center gap-4 border-b py-2.5">
                <div className="min-w-0 flex-1">
                  <Link to={`/explore?system=${system.id}`} className="inline-flex items-center gap-2.5 py-1 font-medium hover:text-primary"><Dot color={system.color} />{system.short}</Link>
                  <p className="text-[13px] text-muted-foreground tabular-nums">{done} of {total} main structures opened</p>
                </div>
                <Button asChild variant="secondary" className="h-10"><Link to={`/learn/cards?system=${system.id}`} aria-label={`Cards ${known}/${cards.length} known, ${system.short}`}>Cards <span className="text-muted-foreground tabular-nums">{known}/{cards.length}</span></Link></Button>
              </li>
            );
          })}
        </ul>
      </section>
      <p className="mt-10 border-t pt-4 text-xs text-muted-foreground">For education only. This is not medical advice and cannot be used for diagnosis.</p>
    </>
  );
}

const stateOf = (tour, progress) => {
  if (progress && !progress.done) return `Stop ${progress.step + 1} of ${tour.stops.length}`;
  return progress ? 'Finished' : `${tour.stops.length} stops`;
};

/** Suggests something the reader has not opened. The order is drawn once, so the suggestion does not jump around. */
function Discover({ catalog, explored }) {
  const [order] = useState(() => shuffle(cardsOf(catalog).filter((u) => u.available)));
  const [at, setAt] = useState(0);
  const opened = new Set(Object.keys(explored).map((id) => catalog.get(id)?.contentKey));
  const left = order.filter((u) => !opened.has(u.contentKey));
  if (!left.length) return <p className="self-center text-muted-foreground">You have opened every structure that has a written entry.</p>;
  const unit = left[at % left.length];
  return (
    <div className="border-t pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
      <h2 className="text-base text-muted-foreground">Not opened yet</h2>
      <p className="mt-2 text-lg font-semibold [font-stretch:110%]" aria-live="polite" data-testid="suggestion">{unit.name}</p>
      <p className="mt-1 text-sm text-muted-foreground">{unit.content.description}</p>
      <div className="mt-4 flex gap-2">
        <Button asChild variant="secondary"><Link to={exploreLink(unit.id)}>Open in 3D</Link></Button>
        <Button variant="ghost" onClick={() => setAt(at + 1)}><Shuffle />Another</Button>
      </div>
    </div>
  );
}
