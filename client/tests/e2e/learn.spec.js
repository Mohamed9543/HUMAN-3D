import { expect, loaded, test } from './fixtures';

const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test('a tour starts in the learning center, moves the model, and is resumed after a reload', async ({ page }) => {
  await page.goto('/learn');
  expect(await fits(page)).toBe(true);
  await page.getByRole('link', { name: 'Start this tour' }).click();
  await loaded(page);
  const tour = page.getByTestId('tour');
  await expect(tour).toContainText('stop 1 of 9');
  await expect(page.getByTestId('unit-name')).toHaveText('Superior vena cava');
  await page.waitForTimeout(1500);
  const canvas = page.getByTestId('viewport').locator('canvas');
  const before = await canvas.screenshot();
  await tour.getByRole('button', { name: 'Next' }).click();
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByTestId('unit-name')).toHaveText('Heart');
  await expect(page).toHaveURL(/tour=cardiovascular&stop=3/);
  await page.waitForTimeout(1500);
  expect((await canvas.screenshot()).equals(before)).toBe(false);
  expect(await fits(page)).toBe(true);
  await page.reload();
  await expect(tour).toContainText('stop 3 of 9');
  await page.goto('/learn');
  await expect(page.getByRole('link', { name: 'Continue at stop 3' })).toBeVisible();
});

test('a finished tour leads to its quiz, and a new link ends the tour', async ({ page }) => {
  await page.goto('/explore?tour=respiratory&stop=7');
  const tour = page.getByTestId('tour');
  await tour.getByRole('button', { name: 'Finish' }).click();
  await expect(tour.getByRole('link', { name: 'Take the quiz' })).toBeVisible();
  await tour.getByRole('link', { name: 'Take the quiz' }).click();
  await expect(page.getByTestId('question')).toBeVisible();
  await page.goto('/progress');
  await expect(page.getByTestId('stats')).toContainText('1 of 5');
  await page.getByRole('link', { name: /^Next: / }).first().click();
  await expect(page.getByTestId('unit-name')).toBeVisible();
  await expect(tour).toHaveCount(0);
});

test('a quiz is taken to the end, and its score and a bookmark appear in progress', async ({ page }) => {
  await page.goto('/learn/quiz/respiratory');
  for (let i = 1; i <= 8; i++) {
    await expect(page.getByText(`Question ${i} of 8`)).toBeVisible();
    await page.getByRole('main').getByRole('listitem').getByRole('button').first().click();
    await expect(page.getByTestId('feedback')).toBeVisible();
    expect(await fits(page)).toBe(true);
    const next = page.getByRole('button', { name: i === 8 ? 'See your result' : 'Next question' });
    await expect(next).toBeInViewport();
    await next.click();
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^\d of 8 correct$/);
  await page.getByRole('link', { name: 'Open Larynx in the workspace' }).first().click();
  await page.getByTestId('details').getByRole('button', { name: 'Bookmark' }).click();
  await page.goto('/progress');
  await expect(page.getByTestId('scores')).toContainText('Airway and lungs');
  await expect(page.getByTestId('bookmarks')).toContainText('Larynx');
  expect(await fits(page)).toBe(true);
});

test('cards show the model first and the answer on request', async ({ page }) => {
  await page.goto('/learn/cards?system=skeletal');
  await expect(page.getByTestId('stage').locator('canvas')).toBeVisible();
  await expect(page.getByText('Loading model')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show the answer' }).click();
  await expect(page.getByRole('heading', { name: 'Functions' })).toBeVisible();
  await page.getByRole('button', { name: 'I knew it' }).click();
  await expect(page.getByText('Card 2 of 10')).toBeVisible();
  await page.goto('/learn');
  await expect(page.getByRole('link', { name: /^Cards 1\/.*Skeletal$/ })).toBeVisible();
});
