import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { TooltipProvider } from '@/components/ui/tooltip';
import { DetailsPanel } from '@/features/workspace/DetailsPanel';
import { SearchBox } from '@/features/workspace/SearchBox';
import { SystemsPanel } from '@/features/workspace/SystemsPanel';
import { Toolbar } from '@/features/workspace/Toolbar';
import { useAtlas } from '@/store/useAtlas';
import { catalog } from '../catalog';

const s = () => useAtlas.getState();
beforeEach(() => s().reset());

test('searching by common name opens the structure', async () => {
  render(<SearchBox catalog={catalog} />);
  await userEvent.type(screen.getByPlaceholderText(/search/i), 'kneecap');
  await userEvent.click(await screen.findByText('Right patella'));
  expect(catalog.get(s().selected).name).toBe('Right patella');
});

test('an empty search says so and suggests what to do', async () => {
  render(<SearchBox catalog={catalog} />);
  await userEvent.type(screen.getByPlaceholderText(/search/i), 'zzzz');
  expect(await screen.findByText(/nothing matches/i)).toBeInTheDocument();
});

test('the heart entry shows its description, functions, links and references', async () => {
  s().select('heart');
  render(<DetailsPanel catalog={catalog} />, { wrapper: MemoryRouter });
  expect(screen.getByTestId('unit-name')).toHaveTextContent('Heart');
  for (const h of ['Functions', 'Location', 'Structure', 'Related structures', 'References']) expect(screen.getByRole('heading', { name: h })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Aorta' }));
  expect(catalog.get(s().selected).name).toMatch(/aorta/i);
});

test('related structures stay on the side of the selected one', () => {
  s().select(catalog.resolve('patella', 'Left').id);
  render(<DetailsPanel catalog={catalog} />, { wrapper: MemoryRouter });
  const related = screen.getByRole('heading', { name: 'Related structures' }).parentElement;
  expect(within(related).getByRole('button', { name: 'Left femur' })).toBeInTheDocument();
  expect(within(related).queryByRole('button', { name: /^Right/ })).toBeNull();
});

test('an entry without a model explains why and offers no viewer actions', () => {
  s().select('thyroid');
  render(<DetailsPanel catalog={catalog} />, { wrapper: MemoryRouter });
  expect(screen.getByTestId('unavailable')).toHaveTextContent('No 3D model yet');
  expect(screen.queryByRole('button', { name: 'Isolate' })).toBeNull();
});

test('all twelve systems can be opened and cycled through visibility', async () => {
  render(<SystemsPanel catalog={catalog} />);
  await userEvent.click(screen.getByRole('button', { name: /^Respiratory ?\d/ }));
  expect(s().activeSystem).toBe('respiratory');
  await userEvent.click(screen.getByRole('button', { name: /^Skeletal system is transparent/ }));
  expect(s().systems.skeletal).toBe('hidden');
  expect(screen.getAllByRole('button', { name: /system is/i })).toHaveLength(12);
});

test('toolbar actions that need a selection stay off until there is one', async () => {
  const ui = () => <TooltipProvider><Toolbar catalog={catalog} root={{ current: null }} /></TooltipProvider>;
  const { rerender } = render(ui());
  const isolate = screen.getByRole('button', { name: 'Isolate' });
  expect(isolate).toHaveAttribute('aria-disabled', 'true');
  await userEvent.click(isolate);
  expect(s().isolated).toBeNull();
  s().select('heart');
  rerender(ui());
  await userEvent.click(screen.getByRole('button', { name: 'Isolate' }));
  expect(s().isolated).toBe('heart');
});
