import { execFileSync } from 'node:child_process';
import { DATABASE } from '../../playwright.config.js';
import { expect, loaded, test } from './fixtures';

const PASSWORD = 'a long test password';
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const newEmail = (info, name) => `${name}-${info.project.name}-${info.workerIndex}-${Date.now()}@example.com`;

async function register(page, name, email) {
  await page.goto('/create-account');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible();
}
async function signIn(page, email, password = PASSWORD) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('progress made as a guest joins a new account and appears on another device', async ({ page, browser }, info) => {
  const email = newEmail(info, 'ada');
  await page.goto('/explore?structure=heart');
  await loaded(page);
  await page.getByRole('button', { name: 'Bookmark' }).click();
  await register(page, 'Ada', email);
  await expect(page.getByText('Saved to your account')).toBeVisible();
  await expect(page.getByTestId('bookmarks')).toContainText('Heart');
  expect(await fits(page)).toBe(true);

  const device = await browser.newContext(info.project.use);
  const other = await device.newPage();
  await signIn(other, email);
  await expect(other.getByTestId('bookmarks')).toContainText('Heart');
  // What the second device does comes back to the first.
  await other.getByRole('button', { name: 'Remove the bookmark on Heart' }).click();
  await other.waitForResponse((r) => r.url().endsWith('/progress/sync') && r.ok());
  await page.reload();
  await expect(page.getByTestId('bookmarks')).toHaveCount(0);
  await device.close();
});

test('signing out removes the progress from the browser and keeps it in the account', async ({ page }, info) => {
  const email = newEmail(info, 'sam');
  await register(page, 'Sam', email);
  await page.goto('/explore?structure=aorta');
  await loaded(page);
  await page.goto('/account');
  expect(await fits(page)).toBe(true);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/progress');
  await expect(page.getByTestId('empty')).toBeVisible();
  await signIn(page, email);
  await expect(page.getByTestId('stats')).toContainText('Structures opened');
  await expect(page.getByRole('link', { name: 'Aorta' }).first()).toBeVisible();
});

test.describe('refusals', () => {
  // The browser itself reports refused requests, which are expected here.
  test.use({ allowErrors: true });
  test('a wrong password is explained, and the account can be deleted', async ({ page }, info) => {
    const email = newEmail(info, 'eve');
    await register(page, 'Eve', email);
    await page.goto('/account');
    await page.getByRole('button', { name: 'Delete my account' }).click();
    await page.getByLabel('Your password', { exact: true }).fill('not the password');
    await page.getByRole('button', { name: 'Delete everything' }).click();
    await expect(page.getByText('This is not your current password.')).toBeVisible();
    await page.getByLabel('Your password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Delete everything' }).click();
    await expect(page).toHaveURL('/');
    await signIn(page, email);
    await expect(page.getByRole('alert')).toHaveText('The email or the password is not right.');
  });
});

test('an administrator named on the server gives a reader access to results', async ({ page, browser }, info) => {
  const [admin, teacher] = [newEmail(info, 'admin'), newEmail(info, 'teacher')];
  const name = `Teacher ${info.project.name}`;
  const device = await browser.newContext(info.project.use);
  const other = await device.newPage();
  await register(other, name, teacher);
  await other.goto('/admin');
  await expect(other.getByRole('heading', { name: 'This page is for educators' })).toBeVisible();

  await register(page, 'Admin', admin);
  execFileSync(process.execPath, ['../server/src/make-admin.js', admin], { env: { ...process.env, MONGODB_URL: DATABASE } });
  await page.goto('/admin');
  await expect(page.getByTestId('totals')).toBeVisible();
  await page.getByLabel('Name or email').fill(teacher);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByTestId('accounts').getByRole('listitem')).toHaveCount(1);
  await page.getByLabel(`Role of ${name}`).selectOption('Educator');
  await expect(page.getByText(`${name} got a new role: Reader to Educator, by Admin`)).toBeVisible();
  expect(await fits(page)).toBe(true);

  await other.reload();
  await expect(other.getByTestId('totals')).toBeVisible();
  await expect(other.getByRole('heading', { name: 'Accounts' })).toHaveCount(0);
  await device.close();
});
