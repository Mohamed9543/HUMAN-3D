import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { Conversation } from '@/features/ask/Ask';
import { assistant } from '@/lib/assistant';
import { useAsk } from '@/store/useAsk';
import { catalog } from '../catalog';

const open = (query = '') => render(<MemoryRouter initialEntries={[`/ask${query}`]}><Conversation catalog={catalog} /></MemoryRouter>);
const type = async (text) => userEvent.type(screen.getByLabelText('Your question'), `${text}{Enter}`);
const last = () => screen.getAllByTestId('answer').at(-1);

beforeEach(() => useAsk.getState().clear());

test('a question gets a quoted answer with its source and a way into 3D', async () => {
  open();
  await type('What does the liver do?');
  const answer = within(await screen.findByTestId('answer'));
  expect(screen.getByRole('heading', { name: 'What does the liver do?' })).toBeInTheDocument();
  expect(answer.getByText('Produces bile, which helps to digest fats')).toBeInTheDocument();
  expect(answer.getByRole('link', { name: 'Show in 3D: Liver' })).toHaveAttribute('href', '/explore?structure=liver');
  expect(answer.getAllByRole('link', { name: /opens in a new tab/ })[0].getAttribute('href')).toContain('openstax.org');
  expect(screen.getByLabelText('Your question')).toHaveValue('');
});

test('suggestions ask the next question, and only the newest answer has them', async () => {
  open();
  await userEvent.click(screen.getByRole('button', { name: 'Where is the pancreas?' }));
  await userEvent.click(await screen.findByRole('button', { name: 'What does the pancreas do?' }));
  expect(screen.getAllByTestId('answer')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'What does the pancreas do?' })).not.toBeInTheDocument();
  expect(within(last()).getAllByRole('button').length).toBeGreaterThan(0);
});

test('someone who comes from a structure can ask about "it"', async () => {
  open('?about=heart');
  expect(screen.getByRole('heading', { name: 'About the heart' })).toBeInTheDocument();
  await type('where is it');
  expect(await screen.findByText(/^In the mediastinum/)).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'About the heart' })).not.toBeInTheDocument();
});

test('an address that names nothing real opens the normal page', () => {
  open('?about=nonsense');
  expect(screen.getByRole('heading', { name: 'Questions to start with' })).toBeInTheDocument();
});

test('a structure without a model says so instead of linking to one', async () => {
  open();
  await type('What does the uterus do?');
  expect(await screen.findByText('No 3D model yet.')).toBeInTheDocument();
  expect(within(last()).queryByRole('link', { name: /^Show/ })).not.toBeInTheDocument();
});

test('a medical question is turned away, and a comparison links to the comparison page', async () => {
  open();
  await type('my knee hurts');
  expect(await screen.findByText(/question for a health professional/)).toBeInTheDocument();
  await type('radius vs ulna');
  expect(within(last()).getByRole('link', { name: /side by side/ }).getAttribute('href')).toMatch(/^\/compare\?a=.+&b=.+/);
});

test('an empty question is not sent, and clearing starts over', async () => {
  open();
  await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
  expect(screen.queryByTestId('answer')).not.toBeInTheDocument();
  await type('heart');
  await screen.findByTestId('answer');
  await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
  expect(screen.queryByTestId('answer')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Your question')).toHaveFocus();
});

test('a provider that fails leaves a message, and the next question works', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(assistant, 'ask').mockRejectedValueOnce(new Error('down'));
  open();
  await type('heart');
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be put together');
  await type('liver');
  expect(await screen.findByTestId('answer')).toBeInTheDocument();
  quiet.mockRestore();
});
