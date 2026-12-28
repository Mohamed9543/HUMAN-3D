import { expect, loaded, test } from './fixtures';

const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test('a question leads to an answer, into 3D and back', async ({ page }) => {
  await page.goto('/ask');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('HUMAN AI');
  await page.getByLabel('Your question').fill('Which muscle bends the elbow?');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('answer')).toContainText('Flexes the forearm at the elbow');
  await page.getByLabel('Your question').fill('radius vs ulna');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(page.getByTestId('answer')).toHaveCount(2);
  // The new question is at the top, not hidden below the first answer.
  await expect.poll(async () => (await page.getByRole('heading', { name: 'radius vs ulna' }).boundingBox()).y).toBeLessThan(300);
  expect(await fits(page)).toBe(true);
  await page.getByRole('link', { name: 'Show in 3D: Radius' }).click();
  await loaded(page);
  await page.goBack();
  await expect(page.getByTestId('answer')).toHaveCount(2);
});

test('the workspace hands its structure over', async ({ page }) => {
  await page.goto('/explore?structure=heart');
  await page.getByTestId('details').getByRole('link', { name: 'Ask HUMAN AI' }).click();
  await expect(page.getByRole('heading', { name: 'About the heart' })).toBeVisible();
  await page.getByLabel('Your question').fill('where is it?');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('answer')).toContainText('mediastinum');
});
