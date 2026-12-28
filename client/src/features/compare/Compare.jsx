import { Link, useSearchParams } from 'react-router';
import { ArrowLeftRight, Box } from 'lucide-react';
import { Dot, PageShell } from '@/components/PageShell';
import { ReferenceLinks } from '@/components/ReferenceLinks';
import { Button } from '@/components/ui/button';
import { systemById } from '@/data/systems';
import { exploreLink } from '@/lib/catalog';
import { commonOf, PAIRS, partnersOf } from '@/lib/compare';
import { categoryOf, SOURCES } from '@/lib/describe';
import { useTitle } from '@/lib/hooks';
import { UnitPicker } from './UnitPicker';
import { UnitStage } from './UnitStage';

const compare = (a, b) => `/compare?a=${encodeURIComponent(a.id)}&b=${encodeURIComponent(b.id)}`;

const TITLE = 'Compare two structures';

export default function Compare() {
  return <PageShell title={TITLE}>{(catalog) => <Comparison catalog={catalog} />}</PageShell>;
}

/** The two choices live in the address, so a comparison can be shared and the back button works. */
export function Comparison({ catalog }) {
  const [params, setParams] = useSearchParams();
  const read = (k) => (params.get(k) ? catalog.resolve(params.get(k)) : null);
  const a = read('a');
  const second = read('b');
  const b = second === a ? null : second;
  const set = (next) => setParams(Object.fromEntries(Object.entries({ a: a?.id, b: b?.id, ...next }).filter(([, v]) => v)), { preventScrollReset: true });
  const both = a && b;

  useTitle(both ? `${a.name} and ${b.name} compared` : TITLE);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-4xl">{TITLE}</h1>
        {both && <Button size="icon" variant="secondary" onClick={() => set({ a: b.id, b: a.id })} aria-label="Swap the two structures" title="Swap"><ArrowLeftRight /></Button>}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-6">
        <UnitPicker catalog={catalog} unit={a} other={b} label="First structure" onChange={(id) => set({ a: id })} />
        <UnitPicker catalog={catalog} unit={b} other={a} label="Second structure" onChange={(id) => set({ b: id })} />
      </div>
      {both ? <Table catalog={catalog} a={a} b={b} /> : <Start catalog={catalog} unit={a ?? b} />}
    </>
  );
}

/** Suggestions while a choice is still missing. */
function Start({ catalog, unit }) {
  const pairs = unit ? partnersOf(catalog, unit).map((u) => [unit, u]) : PAIRS.map((p) => p.map((k) => catalog.resolve(k)));
  if (!pairs.length) return <p className="mt-8 text-muted-foreground">Choose a second structure to see them side by side.</p>;
  return (
    <section className="mt-8">
      <h2 className="text-base font-medium text-muted-foreground">{unit ? 'Choose a second structure, or start with one of these' : 'Choose two structures, or start with one of these pairs'}</h2>
      <ul className="mt-3 grid border-t sm:grid-cols-2 sm:gap-x-10">
        {pairs.map(([x, y]) => (
          <li key={x.id + y.id} className="border-b"><Link to={compare(x, y)} className="block py-3.5 text-lg hover:text-primary">{x.name} <span className="text-muted-foreground">and</span> {y.name}</Link></li>
        ))}
      </ul>
    </section>
  );
}

const Chips = ({ units, shared = [] }) => (
  <ul className="flex flex-wrap gap-1.5">
    {units.map((u) => <li key={u.id}><Link to={exploreLink(u.id)} className={`block rounded-md bg-panel px-2 py-1 text-sm transition-colors hover:bg-accent hover:text-primary ${shared.includes(u) ? 'text-primary' : ''}`}>{u.name}</Link></li>)}
  </ul>
);

const System = ({ id }) => <span className="flex items-center gap-2"><Dot color={systemById[id].color} />{systemById[id].name}</span>;

function Table({ catalog, a, b }) {
  const common = commonOf(catalog, a, b);
  const rows = [
    ['System', (u) => <><System id={u.system} />{u.also.length > 0 && <span className="mt-1 block text-sm text-muted-foreground">Also {u.also.map((id) => systemById[id].short.toLowerCase()).join(', ')}</span>}</>],
    ['Category', categoryOf],
    ['Summary', (u) => u.content?.description],
    ['Location', (u) => u.content?.location],
    ['Functions', (u) => u.content && <ul className="list-disc space-y-1 pl-4 marker:text-muted-foreground">{u.content.functions.map((f) => <li key={f}>{f}</li>)}</ul>],
    ['Structure', (u) => u.content?.structure],
    ['Related structures', (u) => (catalog.related(u).length ? <Chips units={catalog.related(u)} shared={common.shared} /> : null)],
    ['Good to know', (u) => u.content?.note],
    ['3D model', (u) => (u.available ? <a href={SOURCES[u.source].url} target="_blank" rel="noreferrer" className="underline decoration-border underline-offset-3 hover:text-primary">{SOURCES[u.source].name}</a> : 'None yet.')],
    ['References', (u) => <ReferenceLinks items={catalog.references(u)} />],
  ].map(([name, cell]) => ({ name, cells: [cell(a), cell(b)] })).filter((r) => r.cells.some(Boolean));

  return (
    <>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-6">
        {[a, b].map((u, i) => (
          <div key={i} className="min-w-0">
            <UnitStage catalog={catalog} unit={u} />
            <Link to={exploreLink(u.id)} className="mt-2 inline-flex items-center gap-1.5 py-1 text-sm text-muted-foreground hover:text-primary"><Box className="size-4" aria-hidden="true" />Open in the workspace</Link>
          </div>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Drag to turn a model. Each one is enlarged to fill its frame, so the two are not at the same scale.</p>

      <Common a={a} b={b} common={common} />

      {rows.map(({ name, cells }) => (
        <section key={name} className="border-t py-5" data-testid={`row-${name.toLowerCase().replaceAll(' ', '-')}`}>
          <h2 className="text-[13px] font-medium text-muted-foreground">{name}</h2>
          <div className="mt-2 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {[a, b].map((u, i) => (
              <div key={i} className="min-w-0">
                <h3 className="mb-0.5 text-sm text-foreground sm:sr-only">{u.name}</h3>
                {cells[i] || <p className="text-muted-foreground">{u.content ? 'Not covered in this entry.' : 'No written entry yet.'}</p>}
              </div>
            ))}
          </div>
        </section>
      ))}
      <p className="border-t pt-4 text-xs text-muted-foreground">For education only. This is not medical advice and cannot be used for diagnosis.</p>
    </>
  );
}

function Common({ a, b, common: { systems, pair, part, linked, shared } }) {
  const facts = [
    pair && 'They are the left and right of the same structure, so they share one entry.',
    part && `${part[0].name} is part of ${part[1].name.toLowerCase()}.`,
    systems.length > 0 && `Both belong to the ${systems.map((s) => s.short.toLowerCase()).join(' and ')} system${systems.length > 1 ? 's' : ''}.`,
    linked && !pair && `${a.name} and ${b.name.toLowerCase()} are listed as related structures.`,
  ].filter(Boolean);
  return (
    <section className="mt-6 mb-6 rounded-lg bg-surface p-4 sm:p-5" data-testid="common">
      <h2 className="text-base">In common</h2>
      {facts.length > 0 && <ul className="mt-2 space-y-1">{facts.map((f) => <li key={f}>{f}</li>)}</ul>}
      {shared.length > 0 && <div className="mt-3"><p className="mb-1.5 text-sm text-muted-foreground">Related to both</p><Chips units={shared} /></div>}
      {!facts.length && !shared.length && <p className="mt-2 text-muted-foreground">They belong to different systems, and their entries do not link to each other.</p>}
    </section>
  );
}
