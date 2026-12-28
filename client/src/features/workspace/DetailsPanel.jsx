import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { Bookmark, Columns2, Crosshair, EyeOff, Focus, MessageCircleQuestion, X } from 'lucide-react';
import { ReferenceLinks } from '@/components/ReferenceLinks';
import { Button } from '@/components/ui/button';
import { quizOf } from '@/data/quizzes';
import { systemById, SYSTEMS } from '@/data/systems';
import { TOURS } from '@/data/tours';
import { categoryOf, SOURCES } from '@/lib/describe';
import { useAtlas } from '@/store/useAtlas';
import { useStudy } from '@/store/useStudy';

export function DetailsPanel({ catalog }) {
  const selected = useAtlas((s) => s.selected);
  const active = useAtlas((s) => s.activeSystem);
  const scroller = useRef(null);
  useEffect(() => { scroller.current?.scrollTo?.(0, 0); }, [selected, active]);
  const unit = catalog.get(selected);
  return (
    <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-8" data-testid="details">
      {unit ? <Unit catalog={catalog} unit={unit} /> : active ? <SystemOverview catalog={catalog} system={systemById[active]} /> : <Welcome catalog={catalog} />}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="mt-6">
      <h3 className="mb-1.5 text-[13px] text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Links({ catalog, units }) {
  const { locate } = useAtlas.getState();
  return (
    <ul className="flex flex-wrap gap-1.5">
      {units.map((u) => (
        <li key={u.id}>
          <button type="button" onClick={() => locate(catalog, u.id)} className="rounded-md bg-panel px-2 py-1 text-left text-sm transition-colors hover:bg-accent hover:text-primary">{u.name}</button>
        </li>
      ))}
    </ul>
  );
}

function References({ items }) {
  if (!items.length) return null;
  return (
    <Section title="References">
      <ReferenceLinks items={items} />
    </Section>
  );
}

const Disclaimer = () => <p className="mt-8 border-t pt-4 text-xs text-muted-foreground">For education only. This is not medical advice and cannot be used for diagnosis.</p>;

function Unit({ catalog, unit }) {
  const { select, look, isolate, hide, focusSystem } = useAtlas.getState();
  const isolated = useAtlas((s) => s.isolated);
  const marked = useStudy((s) => s.bookmarks.some((b) => b.id === unit.id));
  const c = unit.content;
  const organ = unit.kind === 'structure' ? catalog.organAt(unit.parts[0]) : null;
  const plain = unit.name.replace(/^(left|right) /i, '').toLowerCase();
  const related = catalog.related(unit);
  const nearby = related.length ? related : catalog.neighbours(unit);
  const facts = [
    ['Category', categoryOf(unit)],
    ['Common name', c && ![plain, unit.name.toLowerCase()].includes(c.common.toLowerCase()) ? c.common : null],
    ['Group', unit.available ? unit.group : null],
    ['FMA identifier', unit.fma?.replace('FMA', '')],
  ].filter(([, v]) => v);
  return (
    <article>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl break-words" data-testid="unit-name">{unit.name}</h2>
          {c && c.name.toLowerCase() !== plain && <p className="mt-1 text-muted-foreground italic" lang="la">{c.name}</p>}
        </div>
        <Button size="icon-sm" variant="ghost" aria-pressed={marked} onClick={() => useStudy.getState().toggleBookmark(unit.id)} aria-label="Bookmark" title={marked ? 'Remove the bookmark' : 'Bookmark'} className="aria-pressed:text-primary"><Bookmark className={marked ? 'fill-current' : ''} /></Button>
        <Button size="icon-sm" variant="ghost" onClick={() => select(null)} aria-label="Close details"><X /></Button>
      </div>
      <button type="button" onClick={() => focusSystem(unit.system)} className="mt-3 inline-flex items-center gap-2 text-sm hover:text-primary" title={`Show only the ${systemById[unit.system].name.toLowerCase()}`}>
        <span className="size-2.5 rounded-full" style={{ background: systemById[unit.system].color }} aria-hidden="true" />{systemById[unit.system].name}
      </button>
      {unit.also.length > 0 && <p className="mt-1 text-[13px] text-muted-foreground">Also part of the {unit.also.map((id) => systemById[id].short.toLowerCase()).join(' and ')} system{unit.also.length > 1 ? 's' : ''}</p>}
      {organ && <p className="mt-1 text-[13px] text-muted-foreground">Part of <button type="button" className="text-foreground underline decoration-border underline-offset-3 hover:text-primary" onClick={() => select(organ.id)}>{organ.name}</button></p>}

      {unit.available ? (
        <div className="mt-4 grid grid-cols-2 gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => look({ type: 'focus', id: unit.id })}><Crosshair />Focus</Button>
          <Button size="sm" variant="secondary" aria-pressed={!!isolated} onClick={() => isolate(unit.id)}><Focus />{isolated ? 'Show all' : 'Isolate'}</Button>
          <Button size="sm" variant="secondary" onClick={() => hide(catalog, unit.id)}><EyeOff />Hide</Button>
          <Button asChild size="sm" variant="secondary"><Link to={`/compare?a=${unit.id}`}><Columns2 />Compare</Link></Button>
        </div>
      ) : (
        <p className="mt-4 rounded-lg border border-warning/35 bg-warning/8 p-3 text-sm" data-testid="unavailable"><strong className="font-semibold">No 3D model yet.</strong> {c.unavailable}</p>
      )}

      {c && <Button asChild size="sm" variant="secondary" className="mt-1.5 w-full"><Link to={`/ask?about=${unit.id}`}><MessageCircleQuestion />Ask HUMAN AI</Link></Button>}

      {c ? (
        <>
          <p className="mt-5">{c.description}</p>
          <Section title="Functions"><ul className="list-disc space-y-1 pl-4 marker:text-muted-foreground">{c.functions.map((f) => <li key={f}>{f}</li>)}</ul></Section>
          <Section title="Location"><p>{c.location}</p></Section>
          {c.structure && <Section title="Structure"><p>{c.structure}</p></Section>}
          {c.note && <Section title="Good to know"><p>{c.note}</p></Section>}
        </>
      ) : (
        <p className="mt-5 text-muted-foreground">There is no written entry for this structure yet. Its name, grouping and identifier come from the 3D dataset.</p>
      )}

      {nearby.length > 0 && <Section title={related.length ? 'Related structures' : `Also in ${unit.group.toLowerCase()}`}><Links catalog={catalog} units={nearby} /></Section>}
      <Section title="Catalog">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {facts.map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
          {unit.available && <div className="contents"><dt className="text-muted-foreground">3D model</dt><dd><a href={SOURCES[unit.source].url} target="_blank" rel="noreferrer" className="underline decoration-border underline-offset-3 hover:text-primary">{SOURCES[unit.source].name}</a></dd></div>}
        </dl>
      </Section>
      <References items={catalog.references(unit)} />
      <Disclaimer />
    </article>
  );
}

function SystemOverview({ catalog, system }) {
  const { clearSystem, goToStop } = useAtlas.getState();
  const touring = useAtlas((s) => !!s.tour);
  const tour = TOURS.find((t) => t.system === system.id);
  const refs = catalog.references({ system: system.id });
  return (
    <article>
      <div className="flex items-start gap-2">
        <h2 className="flex-1 text-xl" data-testid="system-name">{system.name}</h2>
        <Button size="icon-sm" variant="ghost" onClick={clearSystem} aria-label="Close overview"><X /></Button>
      </div>
      <p className="mt-4">{system.overview}</p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {tour && !touring && <Button size="sm" onClick={() => goToStop(catalog, tour.id, 0)}>Take the tour</Button>}
        <Button asChild size="sm" variant="secondary"><Link to={`/learn/cards?system=${system.id}`}>Cards</Link></Button>
        <Button asChild size="sm" variant="secondary"><Link to={`/learn/quiz/${quizOf(system.id).id}`}>Quiz</Link></Button>
      </div>
      <Section title="Principal structures"><Links catalog={catalog} units={system.key.map((k) => catalog.resolve(k)).filter(Boolean)} /></Section>
      <Section title="Links with other systems"><p>{system.relations}</p></Section>
      {system.missing && <Section title="What the model leaves out"><p className="text-muted-foreground">{system.missing}</p></Section>}
      <References items={refs} />
      <Disclaimer />
    </article>
  );
}

function Welcome({ catalog }) {
  const { focusSystem } = useAtlas.getState();
  return (
    <div>
      <h2 className="text-xl">Select a structure</h2>
      <p className="mt-3 text-muted-foreground">Click any part of the body to read about it. Click an organ once to select it whole, and again to select the part under the pointer.</p>
      <Section title="Start with a system">
        <ul className="-mx-2">
          {SYSTEMS.slice(0, 6).map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => focusSystem(s.id)} className="flex w-full gap-3 rounded-md px-2 py-2 text-left hover:bg-panel">
                <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                <span><span className="block">{s.short}</span><span className="block text-[13px] text-muted-foreground">{s.summary}</span></span>
              </button>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="About this body">
        <p className="text-sm text-muted-foreground">
          An adult male reference body with {catalog.structures.length.toLocaleString('en')} separate structures, from <a className="text-foreground underline underline-offset-3" href={SOURCES.bp3d.url} target="_blank" rel="noreferrer">BodyParts3D</a>. The lungs come from the <a className="text-foreground underline underline-offset-3" href={SOURCES.hra.url} target="_blank" rel="noreferrer">Human Reference Atlas</a>. Meshes are simplified for the web. Colors follow atlas conventions, with arteries in red and veins in blue.
        </p>
      </Section>
      <Disclaimer />
    </div>
  );
}
