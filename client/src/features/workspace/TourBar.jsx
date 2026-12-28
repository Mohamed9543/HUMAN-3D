import { useEffect } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { quizOf } from '@/data/quizzes';
import { tourById } from '@/data/tours';
import { useAtlas } from '@/store/useAtlas';
import { useStudy } from '@/store/useStudy';

/** The current stop of a guided tour, with the controls to move through it. The entry itself is in the details panel. */
export function TourBar({ catalog, tour: { id, step } }) {
  const selected = useAtlas((s) => s.selected);
  const { goToStop, endTour } = useAtlas.getState();
  const tour = tourById[id];
  const { stops } = tour;
  const stop = stops[step];
  const unit = stop && catalog.resolve(stop.key);
  const go = (n) => goToStop(catalog, id, n);

  useEffect(() => {
    const { reachStop, finishTour } = useStudy.getState();
    if (step < stops.length) reachStop(id, step); else finishTour(id);
  }, [id, step, stops]);

  return (
    <section className="shrink-0 border-b bg-panel px-4 py-3 lg:px-5" aria-label={`Guided tour: ${tour.title}`} data-testid="tour">
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground"><span className="text-foreground">{tour.title}</span>{stop && <span className="tabular-nums">, stop {step + 1} of {stops.length}</span>}</p>
        <Button size="icon-sm" variant="ghost" onClick={endTour} aria-label="Leave the tour" title="Leave the tour"><X /></Button>
      </div>
      <div className="mt-1.5 flex gap-0.5" aria-hidden="true">{stops.map((s, i) => <span key={s.key} className={`h-0.5 flex-1 rounded-full transition-colors ${i <= step ? 'bg-primary' : 'bg-input'}`} />)}</div>
      <p className="mt-2.5" aria-live="polite">{stop ? stop.lead : `That was the last of ${stops.length} stops. Test what you remember, or keep exploring.`}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="icon-lg" variant="secondary" disabled={step === 0} onClick={() => go(step - 1)} aria-label="Previous stop" title="Previous stop"><ArrowLeft /></Button>
        {stop
          ? <Button size="lg" onClick={() => go(step + 1)}>{step + 1 === stops.length ? 'Finish' : 'Next'}<ArrowRight /></Button>
          : <Button asChild size="lg"><Link to={`/learn/quiz/${quizOf(tour.system).id}`}>Take the quiz</Link></Button>}
        {!stop && <Button asChild size="lg" variant="ghost"><Link to="/learn">All tours</Link></Button>}
        {unit && selected !== unit.id && <Button size="lg" variant="ghost" className="px-3" onClick={() => go(step)}>Back to this stop</Button>}
      </div>
    </section>
  );
}
