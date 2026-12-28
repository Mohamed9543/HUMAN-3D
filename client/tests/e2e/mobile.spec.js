import { expect, loaded, test } from './fixtures';

const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test('the phone layout uses bottom navigation and collapsible panels', async ({ page }) => {
  await page.goto('/explore');
  await loaded(page);
  expect(await fits(page)).toBe(true);
  const nav = page.getByRole('navigation', { name: 'Panels' });
  await nav.getByRole('button', { name: 'Search' }).click();
  await page.getByPlaceholder(/search/i).fill('kneecap');
  await page.getByText('Right patella').click();
  await expect(page.getByTestId('unit-name')).toHaveText('Right patella');
  await nav.getByRole('button', { name: 'Details' }).click();
  await expect(page.getByTestId('details')).toBeHidden();
});

test('a tap selects a structure', async ({ page }) => {
  await page.goto('/explore');
  await loaded(page);
  await page.waitForTimeout(1500);
  const box = await page.getByTestId('viewport').locator('canvas').boundingBox();
  await page.touchscreen.tap(box.x + box.width * 0.54, box.y + box.height * 0.27);
  await expect(page.getByTestId('unit-name')).toBeVisible();
});

test('the landing page does not scroll sideways', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await fits(page)).toBe(true);
});
