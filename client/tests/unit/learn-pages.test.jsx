import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router';
import Cards from '@/features/learn/Cards';
import Learn from '@/features/learn/Learn';
import Progress from '@/features/learn/Progress';
import Quiz from '@/features/learn/Quiz';
import { DetailsPanel } from '@/features/workspace/DetailsPanel';
import { TourBar } from '@/features/workspace/TourBar';
import { QUIZZES } from '@/data/quizzes';
import { TOURS } from '@/data/tours';
import { questionOf } from '@/lib/quiz';
import { useAtlas } from '@/store/useAtlas';
import { useStudy } from '@/store/useStudy';
import { catalog } from '../catalog';

vi.mock('@/lib/catalog', async (original) => ({ ...await original(), loadCatalog: async () => (await import('../catalog')).catalog }));
vi.mock('@/lib/hooks', async (original) => ({ ...await original(), hasWebGL: () => false }));
window.scrollTo = () => {};

const study = () => useStudy.getState();
beforeEach(() => { study().clear(); useAtlas.getState().reset(); useAtlas.getState().endTour(); });

const open = (url) => render(<RouterProvider router={createMemoryRouter([
  { path: '/learn', element: <Learn /> }, { path: '/learn/quiz/:id', element: <Quiz /> },
  { path: '/learn/cards', element: <Cards /> }, { path: '/progress', element: <Progress /> }, { path: '*', element: null },
], { initialEntries: [url] })} />);

const questions = QUIZZES.find((q) => q.id === 'digestive').questions.map((q) => questionOf(catalog, q));
const current = () => questions.find((q) => q.prompt === screen.getByTestId('question').textContent && (!q.detail || screen.queryByText(q.detail)));

test('a quiz gives feedback, locks each answer, scores the round and saves it once', async () => {
  open('/learn/quiz/digestive');
  await screen.findByTestId('question');
  // Without WebGL the question about a model is left out.
  const total = questions.filter((q) => q.kind !== 'model').length;
  for (let i = 0; i < total; i++) {
    const q = current();
    const wrong = q.options[1].label;
    const right = q.options[0].label;
    await userEvent.click(screen.getByRole('button', { name: i === 0 ? wrong : right }));
    expect(screen.getByTestId('feedback')).toHaveTextContent(i === 0 ? 'Not quite' : 'Correct');
    expect(screen.getByRole('button', { name: /^(Next question|See your result)$/ })).toHaveFocus();
    if (i === 0) {
      await userEvent.click(screen.getByRole('button', { name: new RegExp(right) }));
      expect(screen.getByTestId('feedback')).toHaveTextContent('Not quite');
    }
    const next = screen.getByRole('button', { name: i === total - 1 ? 'See your result' : 'Next question' });
    await userEvent.click(next);
  }
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(`${total - 1} of ${total} correct`);
  expect(screen.getByTestId('result')).toHaveTextContent('You answered:');
  expect(study().attempts).toMatchObject([{ quiz: 'digestive', score: total - 1, total }]);
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByText(`Question 1 of ${total}`)).toBeInTheDocument();
  expect(study().attempts).toHaveLength(1);
});

test('an unknown quiz says so and leads back', async () => {
  open('/learn/quiz/constructor');
  expect(await screen.findByRole('link', { name: 'See all quizzes' })).toBeInTheDocument();
});

test('cards hide the answer until asked, and remember what was known', async () => {
  open('/learn/cards?system=urinary');
  const name = (await screen.findByTestId('card')).textContent;
  const unit = catalog.units.find((u) => u.name === name);
  expect(screen.queryByText(unit.content.location)).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Show the answer' }));
  expect(screen.getByText(unit.content.location)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'I knew it' }));
  for (let i = 0; i < 3; i++) {
    await userEvent.click(screen.getByRole('button', { name: 'Show the answer' }));
    await userEvent.click(screen.getByRole('button', { name: 'Show it again later' }));
  }
  expect(screen.getByTestId('deck-end')).toHaveTextContent('You knew 1 of 4');
  expect(Object.values(study().cards).filter(Boolean)).toHaveLength(1);
});

test('a new visitor sees an empty progress page with a first step, never invented figures', async () => {
  open('/progress');
  expect(await screen.findByTestId('empty')).toHaveTextContent('Nothing here yet');
  expect(screen.queryByTestId('stats')).toBeNull();
});

test('progress shows what was done, removes bookmarks, and can be erased after a confirmation', async () => {
  study().visit('heart');
  study().toggleBookmark('heart');
  study().finishQuiz('skeletal', 6, 9);
  study().finishQuiz('skeletal', 4, 9);
  open('/progress');
  expect(within(await screen.findByTestId('scores')).getByRole('row', { name: 'Bones 4 of 9 6 of 9' })).toBeInTheDocument();
  await userEvent.click(within(screen.getByTestId('bookmarks')).getByRole('button', { name: /remove/i }));
  expect(study().bookmarks).toEqual([]);
  await userEvent.click(screen.getByRole('button', { name: 'Erase my progress' }));
  await userEvent.click(screen.getByRole('button', { name: 'Keep it' }));
  expect(study().attempts).toHaveLength(2);
  await userEvent.click(screen.getByRole('button', { name: 'Erase my progress' }));
  await userEvent.click(screen.getByRole('button', { name: 'Erase everything' }));
  expect(screen.getByTestId('empty')).toBeInTheDocument();
});

test('the learning center lists every tour and quiz, and offers to continue a tour', async () => {
  study().reachStop('digestive', 4);
  open('/learn');
  expect(await screen.findByRole('link', { name: 'Continue at stop 5' })).toHaveAttribute('href', '/explore?tour=digestive&stop=5');
  for (const t of TOURS) expect(screen.getByRole('link', { name: new RegExp(t.goal) })).toBeInTheDocument();
  for (const q of QUIZZES) expect(screen.getByRole('link', { name: new RegExp(`^${q.title}`) })).toHaveAttribute('href', `/learn/quiz/${q.id}`);
});

test('a structure can be bookmarked from its details', async () => {
  useAtlas.getState().select('heart');
  render(<DetailsPanel catalog={catalog} />, { wrapper: MemoryRouter });
  const button = screen.getByRole('button', { name: 'Bookmark' });
  await userEvent.click(button);
  expect(button).toHaveAttribute('aria-pressed', 'true');
  expect(study().bookmarks[0].id).toBe('heart');
});

test('a tour is walked to its end, saved, and leads to the quiz of its system', async () => {
  const Player = () => { const tour = useAtlas((s) => s.tour); return tour && <TourBar catalog={catalog} tour={tour} />; };
  useAtlas.getState().goToStop(catalog, 'respiratory', 0);
  render(<Player />, { wrapper: MemoryRouter });
  const { stops } = TOURS.find((t) => t.id === 'respiratory');
  expect(screen.getByRole('button', { name: 'Previous stop' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(study().tours.respiratory).toEqual({ step: 1, done: null });
  // Looking at something else does not lose the place.
  useAtlas.getState().select('heart');
  await userEvent.click(await screen.findByRole('button', { name: 'Back to this stop' }));
  expect(useAtlas.getState().selected).toBe(catalog.resolve(stops[1].key).id);
  for (let i = 1; i < stops.length - 1; i++) await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
  expect(study().tours.respiratory.done).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Take the quiz' })).toHaveAttribute('href', '/learn/quiz/respiratory');
  await userEvent.click(screen.getByRole('button', { name: 'Leave the tour' }));
  expect(screen.queryByTestId('tour')).toBeNull();
});
