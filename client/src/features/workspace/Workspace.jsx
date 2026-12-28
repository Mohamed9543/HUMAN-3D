import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Info, Layers, MessageCircleQuestion, Search } from 'lucide-react';
import { AccountLink } from '@/components/AccountLink';
import { Brand } from '@/components/Brand';
import { Button } from '@/components/ui/button';
import { systemById } from '@/data/systems';
import { tourById } from '@/data/tours';
import { useCatalog, useMediaQuery, useTitle } from '@/lib/hooks';
import { useAtlas } from '@/store/useAtlas';
import { useStudy } from '@/store/useStudy';
import { DetailsPanel } from './DetailsPanel';
import { SearchBox } from './SearchBox';
import { SystemsPanel } from './SystemsPanel';
import { TourBar } from './TourBar';
import { Viewport } from './Viewport';
import { useShortcuts } from './useShortcuts';

const TABS = [
  { id: 'systems', name: 'Systems', icon: Layers },
  { id: 'search', name: 'Search', icon: Search },
  { id: 'details', name: 'Details', icon: Info },
];

export default function Workspace() {
  const { catalog, error, retry } = useCatalog();
  const root = useRef(null);
  if (error) return (
    <div className="stage grid h-dvh place-items-center p-6" role="alert">
      <div className="max-w-sm space-y-3">
        <h1 className="text-xl">The anatomy catalog did not load</h1>
        <p className="text-muted-foreground">{error.message} Check your connection, then try again.</p>
        <Button onClick={retry}>Try again</Button>
      </div>
    </div>
  );
  return (
    <div ref={root} className="flex h-dvh flex-col overflow-hidden bg-background">
      {catalog ? <Lab catalog={catalog} root={root} /> : <Skeleton />}
    </div>
  );
}

function Lab({ catalog, root }) {
  const wide = useMediaQuery('(min-width: 1100px)');
  const [tab, setTab] = useState('systems');
  const [open, setOpen] = useState(true);
  const selected = useAtlas((s) => s.selected);
  const activeSystem = useAtlas((s) => s.activeSystem);
  const tour = useAtlas((s) => s.tour);
  const zoom = useRef(null);
  const searchRef = useRef(null);
  useLinkState(catalog);
  const focusSearch = useCallback(() => { setTab('search'); setOpen(true); requestAnimationFrame(() => searchRef.current?.focus()); }, []);
  useShortcuts({ catalog, root, camera: zoom, onSearch: focusSearch });

  // On small screens a selection brings its description forward.
  useEffect(() => { if (selected) setTab('details'); }, [selected]);

  useEffect(() => { if (selected) useStudy.getState().visit(selected); }, [selected]);
  useTitle(catalog.get(selected)?.name ?? systemById[activeSystem]?.name ?? 'Anatomy workspace');

  const viewport = (
    <main className="contents">
      <h1 className="sr-only">Anatomy workspace</h1>
      <Viewport catalog={catalog} root={root} camera={zoom} />
    </main>
  );
  const guide = tour && <TourBar catalog={catalog} tour={tour} />;

  if (wide) return (
    <div className="grid min-h-0 flex-1 grid-cols-[20rem_minmax(0,1fr)_21rem]">
      <aside className="flex min-h-0 flex-col border-r bg-surface" aria-label="Systems and search">
        <div className="flex h-14 shrink-0 items-center justify-between px-3"><Brand className="text-sm" /><PageLinks /></div>
        <SearchBox catalog={catalog} inputRef={searchRef}><SystemsPanel catalog={catalog} /></SearchBox>
      </aside>
      {viewport}
      <aside className="flex min-h-0 flex-col border-l bg-surface" aria-label="Details">{guide}<DetailsPanel catalog={catalog} /></aside>
    </div>
  );

  return (
    <>
      <header className="flex h-12 shrink-0 items-center justify-between border-b bg-surface px-3"><Brand /><PageLinks /></header>
      {guide}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {viewport}
        <section
          className={`min-h-0 shrink-0 flex-col border-t bg-surface md:flex md:h-auto md:w-80 md:border-t-0 md:border-l ${open ? 'flex h-[44%]' : 'hidden'}`}
          aria-label={TABS.find((t) => t.id === tab).name}
        >
          {tab === 'systems' && <SystemsPanel catalog={catalog} />}
          {tab === 'search' && <SearchBox catalog={catalog} inputRef={searchRef} />}
          {tab === 'details' && <DetailsPanel catalog={catalog} />}
        </section>
      </div>
      <nav className="grid shrink-0 grid-cols-3 border-t bg-surface pb-[env(safe-area-inset-bottom)]" aria-label="Panels">
        {TABS.map(({ id, name, icon: Icon }) => (
          <button
            key={id} type="button" aria-pressed={tab === id && open}
            onClick={() => { setOpen(tab !== id || !open || window.innerWidth >= 768); setTab(id); }}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ${tab === id && open ? 'text-primary' : 'text-muted-foreground'}`}
          >
            <Icon className="size-5" aria-hidden="true" />{name}
          </button>
        ))}
      </nav>
    </>
  );
}

const PageLinks = () => (
  <nav className="flex gap-2.5 text-[13px] text-muted-foreground" aria-label="Main">
    <Link to="/learn" className="py-2 hover:text-foreground">Learn</Link>
    <Link to="/compare" className="py-2 hover:text-foreground">Compare</Link>
    <Link to="/ask" className="inline-flex items-center py-2 hover:text-foreground" aria-label="Ask HUMAN AI" title="Ask HUMAN AI"><MessageCircleQuestion className="size-5" /></Link>
    <AccountLink icon className="py-2" />
  </nav>
);

/** Keeps /explore?system=…&structure=… or ?tour=…&stop=… in step with the viewer, so any view can be linked to. */
function useLinkState(catalog) {
  const [params, setParams] = useSearchParams();
  const selected = useAtlas((s) => s.selected);
  const activeSystem = useAtlas((s) => s.activeSystem);
  const tour = useAtlas((s) => s.tour);
  const ready = useRef(false);
  useEffect(() => {
    if (!ready.current) {
      ready.current = true;
      const { focusSystem, locate, goToStop, endTour } = useAtlas.getState();
      const asked = params.get('tour');
      if (Object.hasOwn(tourById, asked ?? '')) {
        const last = tourById[asked].stops.length - 1;
        return goToStop(catalog, asked, Math.min(Math.max(parseInt(params.get('stop'), 10) - 1 || 0, 0), last));
      }
      endTour();
      const system = params.get('system');
      const unit = params.get('structure') && catalog.resolve(params.get('structure'));
      if (systemById[system]) focusSystem(system);
      if (unit) locate(catalog, unit.id);
      if (systemById[system] || unit) return;
    }
    const next = new URLSearchParams();
    if (tour) {
      next.set('tour', tour.id);
      next.set('stop', Math.min(tour.step + 1, tourById[tour.id].stops.length));
    } else {
      if (activeSystem) next.set('system', activeSystem);
      if (selected) next.set('structure', selected);
    }
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
  }, [catalog, selected, activeSystem, tour, params, setParams]);
}

function Skeleton() {
  return (
    <div className="grid min-h-0 flex-1 lg:grid-cols-[19rem_1fr_21rem]" role="status" aria-label="Loading the anatomy catalog">
      <div className="hidden space-y-3 border-r bg-surface p-4 lg:block">{Array.from({ length: 12 }, (_, i) => <div key={i} className="h-7 animate-pulse rounded bg-raised/60" />)}</div>
      <div className="stage" />
      <div className="hidden space-y-3 border-l bg-surface p-4 lg:block">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-7 animate-pulse rounded bg-raised/60" />)}</div>
    </div>
  );
}
