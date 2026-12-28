import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { SITE } from '@/data/site';
import Privacy from '@/features/privacy/Privacy';

const before = { ...SITE };
afterEach(() => { Object.assign(SITE, before); });
const open = (who) => { Object.assign(SITE, who); render(<MemoryRouter><Privacy /></MemoryRouter>); };

test('the notice names who runs the site and how to reach them', () => {
  open({ operator: 'Anatomy Club', contact: 'privacy@example.com' });
  expect(screen.getByText(/Anatomy Club runs this site/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'privacy@example.com' })).toHaveAttribute('href', 'mailto:privacy@example.com');
  expect(screen.queryByRole('note')).toBeNull();
});

test('a missing name or address is stated, not hidden', () => {
  open({ operator: 'Anatomy Club', contact: '' });
  expect(screen.getByRole('note')).toHaveTextContent('have not been filled in yet');
  expect(screen.queryByText(/runs this site and is responsible/)).toBeNull();
});
