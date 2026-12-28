import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageShell } from '@/components/PageShell';
import { ReferenceLinks } from '@/components/ReferenceLinks';
import { Button } from '@/components/ui/button';
import { systemById, SYSTEMS } from '@/data/systems';
import { UnitStage } from '@/features/compare/UnitStage';
import { exploreLink } from '@/lib/catalog';
import { useTitle } from '@/lib/hooks';
import { deckOf } from '@/lib/study';
import { useStudy } from '@/store/useStudy';

export default function Cards() {
  const [params, setParams] = useSearchParams();
  const system = Object.hasOwn(systemById, params.get('system') ?? '') ? params.get('system') : '';
  const [round, setRound] = useState(0);
  useTitle('Learning cards');
  return (
    <PageShell title="Learning cards">
      {(catalog) => (
        <div className="mx-auto max-w-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl sm:text-4xl">Learning cards</h1>
            <select aria-label="System" value={system} onChange={(e) => setParams(e.target.value ? { system: e.target.value } : {}, { preventScrollReset: true })} className="h-10 rounded-md border border-input bg-surface px-2 text-sm">
              <option value="">All systems</option>
              {SYSTEMS.map((s) => <option key={s.id} value={s.id}>{s.short}</option>)}
            </select>
          </div>
          <Deck key={`${system}-${round}`} catalog={catalog} system={system} again={() => setRound(round + 1)} />
        </div>
      )}
    </PageShell>
  );
}

function Deck({ catalog, system, again }) {
  // Dealt once: marking a card must not reorder the ones still to come.
  const [deck] = useState(() => deckOf(catalog, system, useStudy.getState().cards));
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const [known, setKnown] = useState(0);
  const heading = useRef(null);
  useEffect(() => { if (at > 0) { heading.current?.focus(); window.scrollTo(0, 0); } }, [at]);

  if (at === deck.length) return (
    <div className="mt-8" data-testid="deck-end">
      <h2 ref={heading} tabIndex={-1} className="text-xl outline-none">You knew {known} of {deck.length}</h2>
      <p className="mt-2 text-muted-foreground">The next round starts with the ones you want to see again, then the ones you have not seen.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button size="lg" onClick={again}>Next round</Button>
        <Button asChild size="lg" variant="secondary"><Link to="/learn">Learning center</Link></Button>
      </div>
    </div>
  );

  const unit = deck[at];
  const c = unit.content;
  const mark = (yes) => {
    useStudy.getState().markCard(unit.contentKey, yes);
    if (yes) setKnown(known + 1);
    setOpen(false);
    setAt(at + 1);
  };
  return (
    <div className="mt-6">
      <UnitStage catalog={catalog} unit={unit} />
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <h2 ref={heading} tabIndex={-1} className="text-xl outline-none sm:text-2xl" data-testid="card">{unit.name}</h2>
        <p className="shrink-0 text-sm text-muted-foreground tabular-nums">Card {at + 1} of {deck.length}</p>
      </div>
      {!open ? (
        <>
          <p className="mt-2 text-muted-foreground">What does it do, and where is it? Answer in your head, then check.</p>
          <Button size="lg" className="mt-5" onClick={() => setOpen(true)}>Show the answer</Button>
        </>
      ) : (
        <>
          <div role="status">
            <p className="mt-2">{c.description}</p>
            <h3 className="mt-4 text-[13px] text-muted-foreground">Functions</h3>
            <ul className="mt-1 list-disc space-y-1 pl-4 marker:text-muted-foreground">{c.functions.map((f) => <li key={f}>{f}</li>)}</ul>
            <h3 className="mt-4 text-[13px] text-muted-foreground">Location</h3>
            <p className="mt-1">{c.location}</p>
          </div>
          <div className="mt-4"><ReferenceLinks items={catalog.references(unit)} /></div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button size="lg" autoFocus onClick={() => mark(true)}>I knew it</Button>
            <Button size="lg" variant="secondary" onClick={() => mark(false)}>Show it again later</Button>
            <Button asChild size="lg" variant="ghost"><Link to={exploreLink(unit.id)}>Open in the workspace</Link></Button>
          </div>
        </>
      )}
    </div>
  );
}
