import { lazy, Suspense, useRef, useState } from 'react';
import { Link } from 'react-router';
import { domAnimation, LazyMotion, MotionConfig, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import * as m from 'framer-motion/m';
import { AccountLink } from '@/components/AccountLink';
import { Brand } from '@/components/Brand';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Button } from '@/components/ui/button';
import { SYSTEMS } from '@/data/systems';
import { TOURS } from '@/data/tours';
import { SOURCES } from '@/lib/describe';
import { hasWebGL, useCatalog } from '@/lib/hooks';
import { STEPS } from './steps';

const LandingBody = lazy(() => import('./LandingBody'));
const count = (catalog, id) => catalog?.countIn(id) ?? '';

export function Landing() {
  const { catalog } = useCatalog();
  return (
    <MotionConfig reducedMotion="user"><LazyMotion features={domAnimation}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-panel focus:px-3 focus:py-2">Skip to content</a>
      <Header />
      <main id="main">
        <Dissection catalog={catalog} />
        <Bench />
        <Systems catalog={catalog} />
        <Learning />
        <Sources />
      </main>
      <Footer />
    </LazyMotion></MotionConfig>
  );
}

const NAV = [['#workspace', 'Workspace'], ['#systems', 'Systems'], ['#learning', 'Learning'], ['#sources', 'Sources']];

function Header() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-transparent bg-background/70 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-5 md:px-8">
        <Brand />
        <nav className="hidden gap-6 text-sm text-muted-foreground md:flex" aria-label="Sections">
          {NAV.map(([href, name]) => <a key={href} href={href} className="transition-colors hover:text-foreground">{name}</a>)}
          <Link to="/compare" className="transition-colors hover:text-foreground">Compare</Link>
        </nav>
        <AccountLink className="ml-auto text-sm max-sm:hidden" />
        <Button asChild size="sm" className="max-sm:ml-auto"><Link to="/explore">Explore Anatomy</Link></Button>
      </div>
    </header>
  );
}

/** Opening sequence: the body stays pinned while scrolling removes one layer after another. */
function Dissection({ catalog }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const progress = useTransform(scrollYProgress, [0, 1], [0, STEPS.length - 1]);
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  useMotionValueEvent(progress, 'change', (p) => setStep(Math.round(p)));
  const webgl = hasWebGL();

  return (
    <section ref={ref} className="relative" aria-label="Introduction">
      <div className="stage sticky top-0 h-dvh overflow-hidden">
        {webgl && catalog && (
          <ErrorBoundary fallback={null}>
            <Suspense fallback={null}>
              <m.div className="absolute inset-0 cursor-grab active:cursor-grabbing" initial={{ opacity: 0 }} animate={{ opacity: ready ? 1 : 0 }} transition={{ duration: 0.9 }}>
                <LandingBody catalog={catalog} step={step} progress={progress} onReady={() => setReady(true)} />
              </m.div>
            </Suspense>
          </ErrorBoundary>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-background via-background/80 to-transparent md:hidden" />
      </div>

      <div className="pointer-events-none relative -mt-[100dvh]">
        <Stop>
          <h1 className="text-[clamp(2.5rem,5.4vw,4.75rem)] leading-[1.02] font-semibold [font-stretch:118%]">Explore the human body. Understand every detail.</h1>
          <p className="mt-5 max-w-md text-lg text-muted-foreground">
            An anatomy lab in your browser. {catalog ? catalog.structures.length.toLocaleString('en') : 'Over 1,600'} separate structures to turn, take apart, see through and read about.
          </p>
          <div className="pointer-events-auto mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/explore">Explore Anatomy</Link></Button>
            <Button asChild size="lg" variant="secondary"><Link to="/learn">Start Learning</Link></Button>
          </div>
        </Stop>
        {STEPS.slice(1).map((s) => (
          <Stop key={s.id}>
            <h2 className="text-[clamp(1.75rem,3.2vw,2.75rem)]">{s.title}</h2>
            <p className="mt-4 max-w-md text-lg text-muted-foreground">{s.text(count(catalog, s.id))}</p>
            <Link to={`/explore?system=${s.id}`} className="pointer-events-auto mt-6 inline-block py-1 font-medium text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary">{s.link}</Link>
          </Stop>
        ))}
      </div>
    </section>
  );
}

function Stop({ children }) {
  return (
    <div className="mx-auto flex h-dvh max-w-7xl items-end px-5 pb-14 md:items-center md:px-8 md:pb-0">
      <m.div className="max-w-xl" initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ amount: 0.55 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
        {children}
      </m.div>
    </div>
  );
}

const TOOLS = [
  ['See through it', 'X-ray turns everything but your selection into glass.'],
  ['Take it apart', 'Hide or isolate a structure, an organ or a whole system.'],
  ['Cut through it', 'Move a sagittal, coronal or transverse plane, and click what the cut exposes.'],
  ['Set two side by side', 'Compare the location, functions and structure of any two entries.'],
  ['Read what it does', 'Function, location and related structures, with the textbook chapter behind them.'],
  ['Find it by either name', 'Search “kneecap” or “patella”. Both lead to the same bone.'],
  ['Label what you see', 'Labels name only the structures visible from where you stand.'],
  ['Share what you found', 'The address keeps your system and structure, or the two you compare.'],
];

const SHOTS = [
  { to: '/explore?structure=heart', src: '/previews/section.jpg', caption: 'A transverse section at the level of the heart. Open the heart, then choose Section.', alt: 'The workspace showing the chest cut across, with the chambers of the heart between the two lungs, and the controls that move the plane.' },
  { to: '/compare?a=aorta&b=heart', src: '/previews/compare.jpg', caption: 'The aorta and the heart, compared.', alt: 'The comparison page with the aorta on the left, the heart on the right, and what they have in common below.' },
];

function Bench() {
  return (
    <section id="workspace" className="scroll-mt-16 border-t bg-surface py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <div className="grid gap-4 md:grid-cols-2 md:items-end">
          <h2 className="text-[clamp(1.75rem,3.6vw,3rem)]">The body, the tools and the notes on one bench</h2>
          <p className="max-w-md text-muted-foreground md:justify-self-end">Systems on the left, the model in the middle, the description on the right. On a phone, the panels move below the model.</p>
        </div>
        <Link to="/explore?structure=heart" className="mt-10 block overflow-hidden rounded-xl border shadow-2xl shadow-black/50" aria-label="Open this view of the heart in the workspace">
          <img src="/previews/workspace.jpg" width="1280" height="800" loading="lazy" alt="The workspace with the heart isolated and labeled, its description on the right and the cardiovascular system open on the left." className="w-full" />
        </Link>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {SHOTS.map(({ to, src, alt, caption }) => (
            <Link key={src} to={to} className="group block">
              <span className="block overflow-hidden rounded-xl border"><img src={src} width="1280" height="800" loading="lazy" alt={alt} className="aspect-[8/5] w-full object-cover object-top" /></span>
              <span className="mt-3 block text-muted-foreground group-hover:text-foreground">{caption}</span>
            </Link>
          ))}
        </div>
        <dl className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {TOOLS.map(([name, text]) => (
            <div key={name}><dt className="font-semibold">{name}</dt><dd className="mt-1 text-muted-foreground">{text}</dd></div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Systems({ catalog }) {
  return (
    <section id="systems" className="scroll-mt-16 py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <h2 className="text-[clamp(1.75rem,3.6vw,3rem)]">Twelve systems, one body</h2>
        <p className="mt-4 max-w-xl text-muted-foreground">Each number is how many separate structures the 3D model holds. Where the model has gaps, the system’s page says so.</p>
        <ul className="mt-10 grid border-t md:grid-cols-2 md:gap-x-12">
          {SYSTEMS.map((s) => (
            <li key={s.id} className="border-b">
              <Link to={`/explore?system=${s.id}`} className="group grid grid-cols-[auto_1fr_auto] items-baseline gap-x-4 py-4">
                <span className="size-3 translate-y-px rounded-full transition-transform duration-200 group-hover:scale-125" style={{ background: s.color }} aria-hidden="true" />
                <span>
                  <span className="text-xl font-semibold transition-colors [font-stretch:110%] group-hover:text-primary">{s.short}</span>
                  <span className="mt-0.5 block text-muted-foreground">{s.summary}</span>
                </span>
                <span className="text-muted-foreground tabular-nums">{count(catalog, s.id)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Learning() {
  return (
    <section id="learning" className="scroll-mt-16 border-t bg-surface py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <div className="grid gap-10 md:grid-cols-[1fr_1.35fr] md:items-center md:gap-16">
          <div>
            <h2 className="text-[clamp(1.75rem,3.6vw,3rem)]">Follow a tour, then test yourself</h2>
            <p className="mt-4 max-w-lg text-lg text-muted-foreground">A tour moves the body from one structure to the next and explains the link between them. Quizzes and cards use the same written entries, so every answer has a textbook chapter behind it. HUMAN AI quotes them too, when you have a question of your own.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link to="/learn">Open the learning center</Link></Button>
              <Button asChild size="lg" variant="secondary"><Link to="/ask">Ask HUMAN AI</Link></Button>
            </div>
          </div>
          <Link to="/explore?tour=cardiovascular&stop=3" className="block overflow-hidden rounded-xl border shadow-2xl shadow-black/50" aria-label="Open this stop of the tour “Follow the blood”">
            <img src="/previews/tour.jpg" width="1280" height="800" loading="lazy" alt="The tour “Follow the blood” at its third stop, with the heart selected among the vessels of the chest and the controls for the next stop on the right." className="w-full" />
          </Link>
        </div>
        <ul className="mt-14 grid border-t sm:grid-cols-2 sm:gap-x-12 lg:grid-cols-3">
          {TOURS.map((t) => (
            <li key={t.id} className="border-b">
              <Link to={`/explore?tour=${t.id}`} className="group block py-4">
                <span className="text-lg font-semibold transition-colors [font-stretch:110%] group-hover:text-primary">{t.title}</span>
                <span className="mt-0.5 block text-muted-foreground">{t.goal}, in {t.stops.length} stops</span>
              </Link>
            </li>
          ))}
          <li className="border-b">
            <Link to="/progress" className="group block py-4">
              <span className="text-lg font-semibold transition-colors [font-stretch:110%] group-hover:text-primary">Your progress</span>
              <span className="mt-0.5 block text-muted-foreground">Scores, bookmarks and what is left to open, kept in your browser or your account</span>
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}

const Out = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer" className="text-foreground underline decoration-border underline-offset-4 hover:text-primary">{children}</a>;

function Sources() {
  return (
    <section id="sources" className="scroll-mt-16 border-t py-20 md:py-24">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 md:grid-cols-[1fr_2fr] md:px-8">
        <h2 className="text-2xl">Where the anatomy comes from</h2>
        <div className="grid gap-8 text-muted-foreground sm:grid-cols-2">
          <p>The body is <Out href={SOURCES.bp3d.url}>BodyParts3D</Out>, © The Database Center for Life Science, licensed under <Out href="https://creativecommons.org/licenses/by/4.0/">CC Attribution 4.0 International</Out>. It is one adult male, and we simplified its meshes for the web.</p>
          <p>The lungs come from the <Out href={SOURCES.hra.url}>Human Reference Atlas</Out> (CC BY 4.0). They belong to another body and were scaled to fit this one, so their edges are approximate.</p>
          <p>Descriptions are written from <Out href="https://openstax.org/details/books/anatomy-and-physiology-2e">OpenStax Anatomy and Physiology 2e</Out>. Every entry links to its chapter.</p>
          <p>HUMAN 3D is for education. It does not diagnose, and it does not replace the advice of a health professional.</p>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t bg-surface">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-4 px-5 py-8 text-sm text-muted-foreground md:px-8">
        <Brand className="text-foreground" />
        <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Footer">
          <Link to="/explore" className="hover:text-foreground">Explore Anatomy</Link>
          <Link to="/learn" className="hover:text-foreground">Learning center</Link>
          <Link to="/ask" className="hover:text-foreground">Ask HUMAN AI</Link>
          <Link to="/compare" className="hover:text-foreground">Compare</Link>
          <Link to="/progress" className="hover:text-foreground">Progress</Link>
          <AccountLink className="hover:text-foreground" />
          <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
          {NAV.map(([href, name]) => <a key={href} href={href} className="hover:text-foreground">{name}</a>)}
        </nav>
      </div>
    </footer>
  );
}
