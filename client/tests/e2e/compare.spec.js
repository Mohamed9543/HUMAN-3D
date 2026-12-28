import { expect, test } from './fixtures';

const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test('two structures can be compared from the workspace', async ({ page }) => {
  await page.goto('/explore?structure=heart');
  await page.getByTestId('details').getByRole('link', { name: 'Compare' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Compare two structures');
  await page.getByRole('button', { name: 'Choose the second structure' }).click();
  await page.getByPlaceholder(/search/i).fill('kneecap');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/a=heart&b=/);
  await expect(page.getByTestId('stage').locator('canvas')).toHaveCount(2);
  await expect(page.getByText('Loading model')).toHaveCount(0);
  await expect(page.getByTestId('row-functions')).toBeVisible();
  expect(await fits(page)).toBe(true);
  const url = page.url();
  await page.reload();
  await expect(page).toHaveURL(url);
  await page.getByRole('link', { name: 'Open in the workspace' }).first().click();
  await expect(page.getByTestId('unit-name')).toHaveText('Heart');
});

test('the empty page leads to a comparison, and back returns to it', async ({ page }) => {
  await page.goto('/compare');
  await page.getByRole('link', { name: /radius and right ulna/i }).click();
  await expect(page.getByTestId('common')).toContainText('skeletal system');
  await page.goBack();
  await expect(page.getByRole('link', { name: /radius and right ulna/i })).toBeVisible();
});

test.describe('when the network fails', () => {
  test.use({ allowErrors: true });
  test('a model that does not load can be retried', async ({ page }) => {
    await page.route('**/skeletal.glb', (r) => r.abort());
    await page.goto('/compare?a=heart&b=femur');
    await expect(page.getByRole('alert')).toContainText('did not load');
    await page.unroute('**/skeletal.glb');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByText('Loading model')).toHaveCount(0);
  });
});
