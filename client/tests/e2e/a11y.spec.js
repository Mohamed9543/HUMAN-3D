import { execFileSync } from 'node:child_process';
import AxeBuilder from '@axe-core/playwright';
import { DATABASE } from '../../playwright.config.js';
import { expect, loaded, test } from './fixtures';

/** The WCAG 2.2 A and AA rules that a program can check. Each problem is listed with the elements that have it. */
async function check(page) {
  // Colours are only right once nothing fades or moves any more.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  expect.soft(violations.map((v) => `${page.url()} ${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
}

const PAGES = {
  landing: ['/', (page) => page.getByRole('heading', { level: 1 })],
  comparison: ['/compare?a=aorta&b=heart', (page) => page.getByRole('heading', { level: 1 })],
  'learning center': ['/learn', (page) => page.getByRole('heading', { level: 1 })],
  quiz: ['/learn/quiz/cardiovascular', (page) => page.getByRole('radio').or(page.getByRole('main').getByRole('button')).first()],
  cards: ['/learn/cards?system=skeletal', (page) => page.getByRole('main').getByRole('button').first()],
  'empty progress': ['/progress', (page) => page.getByTestId('empty')],
  'sign-in': ['/sign-in', (page) => page.getByRole('heading', { level: 1 })],
  registration: ['/create-account', (page) => page.getByRole('heading', { level: 1 })],
  'forgotten password': ['/forgot-password', (page) => page.getByRole('heading', { level: 1 })],
  'new password': ['/reset-password#token', (page) => page.getByRole('heading', { level: 1 })],
  'privacy notice': ['/privacy', (page) => page.getByRole('heading', { level: 1 })],
  'unknown address': ['/nowhere', (page) => page.getByRole('heading', { level: 1 })],
};
for (const [name, [address, ready]] of Object.entries(PAGES)) {
  test(`${name} has no accessibility errors`, async ({ page }) => {
    await page.goto(address);
    await expect(ready(page)).toBeVisible();
    await check(page);
  });
}

test('the workspace has no accessibility errors, with a structure and with a section', async ({ page }) => {
  await page.goto('/explore?structure=heart');
  await loaded(page);
  await check(page);
  await page.keyboard.press('c');
  await expect(page.getByRole('slider')).toBeVisible();
  await check(page);
  await page.keyboard.press('/');
  await expect(page.getByRole('combobox').first()).toBeVisible();
  await check(page);
});

test('an answer of HUMAN AI has no accessibility errors', async ({ page }) => {
  await page.goto('/ask');
  await page.getByLabel('Your question').fill('What does the heart do?');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('log')).toContainText('Pumps oxygen-poor blood');
  await check(page);
});

test('the pages of an account have no accessibility errors', async ({ page }, info) => {
  const email = `a11y-${info.project.name}-${Date.now()}@example.com`;
  await page.goto('/create-account');
  await page.getByLabel('Name').fill('Ada');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('a long test password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible();
  await page.goto('/account');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await check(page);
  execFileSync(process.execPath, ['../server/src/make-admin.js', email], { env: { ...process.env, MONGODB_URL: DATABASE } });
  await page.goto('/admin');
  await expect(page.getByTestId('accounts')).toBeVisible();
  await check(page);
});

test('a new page opens at the top with the keyboard inside it, and going back returns to the same place', async ({ page }) => {
  await page.goto('/');
  const link = page.getByRole('contentinfo').getByRole('link', { name: 'Compare' });
  await link.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(500);
  await link.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Compare two structures');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByRole('main')).toBeFocused();
  await page.goBack();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
});

test('every page fits a 320 pixel wide screen, as when zoomed in four times', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const address of ['/', '/explore?structure=heart', '/compare?a=aorta&b=heart', '/ask', '/learn', '/learn/quiz/cardiovascular', '/learn/cards?system=skeletal', '/progress', '/sign-in', '/create-account', '/privacy']) {
    await page.goto(address);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), address).toBeLessThanOrEqual(320);
  }
});

test.describe('after a new version is published', () => {
  test.use({ allowErrors: true });
  test('a page left open loads itself again, once', async ({ page }) => {
    await page.goto('/');
    let asked = 0;
    await page.route(/assets\/Learn-.*\.js/, (route) => { asked += 1; return asked === 1 ? route.fulfill({ status: 404 }) : route.continue(); });
    await page.getByRole('main').getByRole('link', { name: 'Start Learning' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Learning center');
    await page.unrouteAll();
    await page.goto('/');
    await page.route(/assets\/Learn-.*\.js/, (route) => route.fulfill({ status: 404 }));
    await page.getByRole('main').getByRole('link', { name: 'Start Learning' }).click();
    await expect(page.getByRole('heading', { name: 'The learning center could not start' })).toBeVisible();
  });
});
