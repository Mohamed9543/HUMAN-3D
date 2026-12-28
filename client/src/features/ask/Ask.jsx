import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowUp, Box, Columns2 } from 'lucide-react';
import { Dot, PageShell } from '@/components/PageShell';
import { ReferenceLinks } from '@/components/ReferenceLinks';
import { Button } from '@/components/ui/button';
import { systemById } from '@/data/systems';
import { EXAMPLES } from '@/lib/ask';
import { libraryOf } from '@/lib/assistant';
import { exploreLink } from '@/lib/catalog';
import { useTitle } from '@/lib/hooks';
import { useAsk } from '@/store/useAsk';

const TITLE = 'HUMAN AI';

export default function Ask() {
  return <PageShell title={TITLE}>{(catalog) => <Conversation catalog={catalog} />}</PageShell>;
}

/** `?about=<id>` says which structure someone came from, so "where is it?" works at once. */
export function Conversation({ catalog }) {
  const turns = useAsk((s) => s.turns);
  const [params, setParams] = useSearchParams();
  const about = catalog.get(params.get('about'));
  const subject = about?.content ? about : null;
  const newest = useRef(null);
  const input = useRef(null);
  const count = useRef(turns.length);
  const waiting = turns.length > 0 && !turns.at(-1).answer && !turns.at(-1).error;
  useTitle(TITLE);

  // Brings a new question to the top once its answer is there to scroll to. Coming back to the page does the same for the last one.
  useEffect(() => {
    if (waiting) return;
    if (turns.length) newest.current?.scrollIntoView?.({ block: 'start', behavior: turns.length > count.current ? 'smooth' : 'auto' });
    count.current = turns.length;
  }, [turns.length, waiting]);

  const ask = (question) => {
    useAsk.getState().ask(catalog, question, subject ? { units: [subject.id], systems: [] } : undefined);
    if (subject) setParams({}, { replace: true, preventScrollReset: true });
  };
  const clear = () => { useAsk.getState().clear(); input.current?.focus(); };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-4xl">{TITLE}</h1>
        {turns.length > 0 && <Button variant="secondary" onClick={clear} className="h-10">Clear</Button>}
      </div>
      <p className="mt-3 max-w-[65ch] text-muted-foreground">Ask about a structure or a system. Every answer is quoted from the entries of this app, with the textbook chapter it is based on. When the entries do not cover your question, it says so.</p>

      <div role="log" aria-label="Questions and answers">
        {turns.map((t, i) => (
          <article key={t.id} ref={i === turns.length - 1 ? newest : null} className="mt-8 scroll-mt-4 border-t pt-6">
            <h2 className="text-xl break-words sm:text-2xl">{t.question}</h2>
            {t.answer && <Answer catalog={catalog} answer={t.answer} ask={i === turns.length - 1 && !subject ? ask : null} />}
            {t.error && <p role="alert" className="mt-3">The answer could not be put together. Ask again in other words.</p>}
            {!t.answer && !t.error && <p className="mt-3 text-muted-foreground">Looking through the entries…</p>}
          </article>
        ))}
      </div>

      {(subject || !turns.length) && (
        <section className="mt-8" aria-labelledby="starters">
          <h2 id="starters" className="text-base">{subject ? `About the ${subject.name.toLowerCase()}` : 'Questions to start with'}</h2>
          <Questions items={subject ? libraryOf(catalog).starters(subject) : EXAMPLES} ask={ask} />
        </section>
      )}
      <Composer ask={ask} inputRef={input} />
    </div>
  );
}

function Composer({ ask, inputRef }) {
  const [text, setText] = useState('');
  const send = (e) => {
    e.preventDefault();
    if (!text.trim()) return inputRef.current.focus();
    ask(text.trim());
    setText('');
  };
  return (
    <form onSubmit={send} className="sticky bottom-0 mt-8 border-t bg-background pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <label htmlFor="question" className="mb-1.5 block text-sm font-medium">Your question</label>
      <div className="flex gap-2">
        <input
          ref={inputRef} id="question" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} autoComplete="off" enterKeyHint="send" aria-describedby="limits"
          className="h-11 min-w-0 flex-1 rounded-md border border-input bg-surface px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <Button type="submit" size="icon" className="size-11" aria-label="Ask" title="Ask"><ArrowUp className="size-5" /></Button>
      </div>
      <p id="limits" className="mt-2 text-xs text-muted-foreground">For education only, in English. This is not medical advice and does not replace a health professional.</p>
    </form>
  );
}

function Questions({ items, ask }) {
  return (
    <ul className="mt-2 divide-y border-t">
      {items.map((q) => <li key={q}><button type="button" onClick={() => ask(q)} className="min-h-11 w-full py-2.5 text-left text-primary transition-colors hover:bg-surface hover:text-foreground">{q}</button></li>)}
    </ul>
  );
}

const NEXT = { spelling: 'Did you mean', unknown: 'Questions it can answer', about: 'Questions to start with' };

/** `ask` is only given for the newest answer. Older ones keep their quotes and lose their suggestions. */
function Answer({ catalog, answer, ask }) {
  const { kind, text, quotes, compare, related, next } = answer;
  const units = related.map((id) => catalog.get(id));
  return (
    <div data-testid="answer" data-kind={kind}>
      {text && <p className={kind === 'medical' ? 'mt-4 rounded-lg border border-warning/35 bg-warning/8 p-4' : 'mt-3 max-w-[65ch]'}>{text}</p>}
      <div className={compare ? 'mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2' : 'mt-5 space-y-6'}>
        {quotes.map((q) => <Quote key={q.unit ?? q.system} catalog={catalog} quote={q} />)}
      </div>
      {compare && <Button asChild variant="secondary" className="mt-5 h-10"><Link to={`/compare?a=${compare[0]}&b=${compare[1]}`}><Columns2 />See both side by side in 3D</Link></Button>}
      {ask && quotes.length > 0 && units.length > 0 && (
        <section className="mt-6">
          <h3 className="text-sm text-muted-foreground">Explore next in 3D</h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {units.map((u) => <li key={u.id}><Link to={exploreLink(u.id)} className="inline-flex min-h-10 items-center rounded-md bg-panel px-3 text-sm transition-colors hover:bg-accent hover:text-primary">{u.name}</Link></li>)}
          </ul>
        </section>
      )}
      {ask && next.length > 0 && (
        <section className="mt-6">
          <h3 className="text-sm text-muted-foreground">{NEXT[kind] ?? 'Ask next'}</h3>
          <Questions items={next} ask={ask} />
        </section>
      )}
    </div>
  );
}

function Quote({ catalog, quote }) {
  const unit = catalog.get(quote.unit);
  const system = systemById[quote.system ?? unit.system];
  const latin = unit?.content?.name;
  return (
    <section>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-lg"><Dot color={system.color} /><span className="min-w-0 break-words">{quote.title}</span></h3>
          {unit && <p className="text-sm text-muted-foreground">{latin && !quote.title.toLowerCase().includes(latin.toLowerCase()) && <><span className="italic" lang="la">{latin}</span>, </>}{system.name}</p>}
        </div>
        {(!unit || unit.available) && <Button asChild size="sm" variant="secondary" className="h-10"><Link to={unit ? exploreLink(unit.id) : `/explore?system=${system.id}`} aria-label={`Show in 3D: ${quote.title}`}><Box />Show in 3D</Link></Button>}
      </div>
      {quote.parts.length > 0 && (
        <dl className="mt-3 space-y-3">
          {quote.parts.map((p) => (
            <div key={p.field}>
              <dt className="text-[13px] text-muted-foreground">{p.field}</dt>
              <dd className="max-w-[65ch]">
                {p.field === 'Functions' ? <ul className="list-disc space-y-1 pl-4 marker:text-muted-foreground">{p.text.map((x) => <li key={x}>{x}</li>)}</ul> : p.text.map((x) => <p key={x}>{x}</p>)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {unit && !unit.available && <p className="mt-3 text-sm text-muted-foreground"><strong className="font-semibold text-foreground">No 3D model yet.</strong> {unit.content.unavailable}</p>}
      {quote.refs.length > 0 && quote.parts.length > 0 && <div className="mt-3"><p className="mb-1 text-[13px] text-muted-foreground">Based on</p><ReferenceLinks items={quote.refs} /></div>}
    </section>
  );
}
