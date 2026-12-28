import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Check, X } from 'lucide-react';
import { PageShell } from '@/components/PageShell';
import { ReferenceLinks } from '@/components/ReferenceLinks';
import { Button } from '@/components/ui/button';
import { quizById } from '@/data/quizzes';
import { UnitStage } from '@/features/compare/UnitStage';
import { exploreLink } from '@/lib/catalog';
import { hasWebGL, useTitle } from '@/lib/hooks';
import { buildQuiz, scoreOf } from '@/lib/quiz';
import { useStudy } from '@/store/useStudy';

export default function Quiz() {
  const { id } = useParams();
  const quiz = Object.hasOwn(quizById, id) ? quizById[id] : null;
  const [round, setRound] = useState(0);
  useTitle(quiz ? `${quiz.title} quiz` : 'Quiz not found');
  return (
    <PageShell title={quiz?.title ?? 'Quiz not found'}>
      {(catalog) => (quiz ? <Round key={`${id}-${round}`} catalog={catalog} quiz={quiz} again={() => setRound(round + 1)} /> : (
        <>
          <h1 className="text-2xl sm:text-4xl">Quiz not found</h1>
          <p className="mt-3 text-muted-foreground">There is no quiz at this address.</p>
          <Button asChild className="mt-6"><Link to="/learn">See all quizzes</Link></Button>
        </>
      ))}
    </PageShell>
  );
}

function Round({ catalog, quiz, again }) {
  const [questions] = useState(() => buildQuiz(catalog, quiz.id, { models: hasWebGL() }));
  const [answers, setAnswers] = useState([]);
  const [at, setAt] = useState(0);
  const heading = useRef(null);
  const next = useRef(null);
  const answered = answers.length > at;
  // The new question is read out, and the keyboard carries on from it.
  useEffect(() => { if (at > 0) { heading.current?.focus(); window.scrollTo(0, 0); } }, [at]);
  useEffect(() => { if (answered) { next.current?.focus({ preventScroll: true }); next.current?.scrollIntoView({ block: 'nearest' }); } }, [answered]);

  const answer = (id) => {
    if (answered) return;
    const all = [...answers, id];
    setAnswers(all);
    // Saved with the last answer, so closing the page before the result does not lose it.
    if (all.length === questions.length) useStudy.getState().finishQuiz(quiz.id, scoreOf(questions, all), questions.length, Object.fromEntries(questions.map((q, i) => [q.id, all[i]])));
  };

  if (at === questions.length) return <Result quiz={quiz} questions={questions} answers={answers} again={again} heading={heading} />;
  const q = questions[at];
  const model = q.kind === 'model';
  return (
    <div className={`mx-auto ${model ? 'max-w-5xl' : 'max-w-2xl'}`}>
      <div className="flex items-baseline justify-between gap-4 text-sm text-muted-foreground">
        <p>{quiz.title}</p>
        <p className="tabular-nums">Question {at + 1} of {questions.length}</p>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-raised" aria-hidden="true">
        <div className="h-full origin-left bg-primary transition-transform duration-300" style={{ transform: `scaleX(${answers.length / questions.length})` }} />
      </div>
      <h1 ref={heading} tabIndex={-1} className="mt-7 text-xl outline-none sm:text-2xl" data-testid="question">{q.prompt}</h1>
      {q.detail && <p className="mt-3 text-lg text-muted-foreground">{q.detail}</p>}
      <div className={`mt-5 ${model ? 'grid gap-5 lg:grid-cols-[1.25fr_1fr] lg:gap-8' : ''}`}>
        {model && (
          <div>
            <UnitStage catalog={catalog} unit={q.unit} label="3D model of the structure to name. Drag to turn it." />
            <details className="mt-1 text-sm text-muted-foreground"><summary className="w-fit py-1.5 hover:text-foreground">Hint: where it is</summary><p>{q.hint}</p></details>
          </div>
        )}
        <div>
          <ul className="grid gap-2">
            {q.options.map((o) => {
              const right = answered && o.id === q.answer;
              const wrong = answered && answers[at] === o.id && !right;
              return (
                <li key={o.id}>
                  <button
                    type="button" onClick={() => answer(o.id)} aria-disabled={answered || undefined}
                    className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-left transition-colors ${right ? 'border-success/60 bg-success/10' : wrong ? 'border-destructive/60 bg-destructive/10' : answered ? 'cursor-default text-muted-foreground' : 'border-input bg-surface hover:border-primary/60 hover:bg-panel'}`}
                  >
                    {o.label}
                    {right && <span className="flex shrink-0 items-center gap-1.5 text-sm text-success"><Check className="size-4" aria-hidden="true" />Right answer</span>}
                    {wrong && <span className="flex shrink-0 items-center gap-1.5 text-sm text-destructive"><X className="size-4" aria-hidden="true" />Your answer</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <div role="status">
            {answered && (
              <div className="mt-5" data-testid="feedback">
                <h2 className="text-lg">{answers[at] === q.answer ? 'Correct' : 'Not quite'}</h2>
                <p className="mt-1.5 text-muted-foreground">{q.unit.content.description}</p>
              </div>
            )}
          </div>
          {answered && (
            <div className="mt-3">
              <ReferenceLinks items={catalog.references(q.unit)} />
              <Button ref={next} size="lg" className="mt-5 scroll-mb-6" onClick={() => setAt(at + 1)}>{at + 1 === questions.length ? 'See your result' : 'Next question'}</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Result({ quiz, questions, answers, again, heading }) {
  const score = scoreOf(questions, answers);
  return (
    <div className="mx-auto max-w-2xl" data-testid="result">
      <p className="text-sm text-muted-foreground">{quiz.title}</p>
      <h1 ref={heading} tabIndex={-1} className="mt-1 text-2xl outline-none sm:text-4xl">{score} of {questions.length} correct</h1>
      <p className="mt-3 text-muted-foreground">{score === questions.length ? 'You got every question right.' : 'Open the ones you missed in the workspace, then try again. The order changes each time.'}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button size="lg" onClick={again}>Try again</Button>
        <Button asChild size="lg" variant="secondary"><Link to="/learn">All quizzes</Link></Button>
      </div>
      <ol className="mt-8 border-t">
        {questions.map((q, i) => {
          const right = answers[i] === q.answer;
          const label = (id) => q.options.find((o) => o.id === id).label;
          return (
            <li key={q.id} className="grid grid-cols-[auto_1fr_auto] gap-x-3 border-b py-3.5">
              {right ? <Check className="mt-1 size-4 text-success" aria-label="Right" /> : <X className="mt-1 size-4 text-destructive" aria-label="Wrong" />}
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{q.prompt} {q.detail}</p>
                <p className="mt-0.5 font-medium">{label(q.answer)}</p>
                {!right && <p className="text-sm text-muted-foreground">You answered: {label(answers[i])}</p>}
              </div>
              <Link to={exploreLink(q.unit.id)} className="self-center py-2 text-sm text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary" aria-label={`Open ${q.unit.name} in the workspace`}>Open</Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
