import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { Comparison } from '@/features/compare/Compare';
import { commonOf, PAIRS, partnersOf } from '@/lib/compare';
import { catalog } from '../catalog';

const unit = (k, side) => catalog.resolve(k, side);
const open = (query = '') => render(<MemoryRouter initialEntries={[`/compare${query}`]}><Comparison catalog={catalog} /></MemoryRouter>);

test('every suggested pair resolves to two different written entries', () => {
  for (const [a, b] of PAIRS) {
    expect(unit(a)?.content, a).toBeTruthy();
    expect(unit(b)?.content, b).toBeTruthy();
    expect(unit(a)).not.toBe(unit(b));
  }
});

test('common ground comes from the catalog and does not depend on the order', () => {
  const heart = unit('heart'), aorta = unit('aorta'), femur = unit('femur');
  for (const c of [commonOf(catalog, heart, aorta), commonOf(catalog, aorta, heart)]) {
    expect(c.systems.map((s) => s.id)).toEqual(['cardiovascular']);
    expect(c.linked).toBe(true);
  }
  expect(commonOf(catalog, unit('superior vena cava'), unit('inferior vena cava')).shared.map((u) => u.id)).toContain('heart');
  expect(commonOf(catalog, heart, femur)).toMatchObject({ systems: [], linked: false, pair: false, part: null });
  expect(commonOf(catalog, femur, unit('femur', 'Left')).pair).toBe(true);
  const valve = catalog.unitAt(heart.parts[0]);
  expect(commonOf(catalog, heart, valve).part).toEqual([valve, heart]);
});

test('partners never include the structure itself', () => {
  for (const u of catalog.units) expect(partnersOf(catalog, u)).not.toContain(u);
});

test('the empty page offers pairs, and one leads to a full comparison', async () => {
  open();
  expect(screen.queryByRole('button', { name: /swap/i })).toBeNull();
  await userEvent.click(screen.getByRole('link', { name: /aorta and inferior vena cava/i }));
  for (const row of ['system', 'category', 'location', 'functions', 'structure', 'related-structures', 'references']) expect(screen.getByTestId(`row-${row}`)).toBeInTheDocument();
  expect(within(screen.getByTestId('row-location')).getByText(unit('aorta').content.location)).toBeInTheDocument();
  expect(within(screen.getByTestId('row-location')).getByText(unit('inferior vena cava').content.location)).toBeInTheDocument();
  expect(screen.getByTestId('common')).toHaveTextContent('Both belong to the cardiovascular system.');
});

test('structures can be chosen by common name and swapped', async () => {
  open('?a=heart');
  await userEvent.click(screen.getByRole('button', { name: 'Choose the second structure' }));
  await userEvent.type(screen.getByPlaceholderText(/search/i), 'kneecap');
  await userEvent.click(await screen.findByText('Right patella'));
  expect(screen.getByRole('button', { name: 'First structure: Heart. Change' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /swap/i }));
  expect(screen.getByRole('button', { name: 'First structure: Right patella. Change' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Second structure: Heart. Change' })).toBeInTheDocument();
});

test('gaps are stated: no model, no entry, unknown or repeated structure', () => {
  const plain = catalog.units.find((u) => u.available && !u.content);
  const { unmount } = open(`?a=thyroid&b=${plain.id}`);
  expect(screen.getAllByTestId('stage')[0]).toHaveTextContent('No 3D model yet');
  expect(within(screen.getByTestId('row-location')).getByText('No written entry yet.')).toBeInTheDocument();
  unmount();
  open('?a=heart&b=heart');
  expect(screen.getByRole('button', { name: 'Choose the second structure' })).toBeInTheDocument();
  expect(screen.queryByTestId('common')).toBeNull();
});
