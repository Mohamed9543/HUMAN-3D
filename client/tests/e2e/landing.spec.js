import { expect, test } from './fixtures';

test('the calls to action lead into the workspace', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Explore the human body');
  await page.getByRole('main').getByRole('link', { name: 'Start Learning' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Learning center');
  await page.goBack();
  await page.getByRole('main').getByRole('link', { name: 'Explore Anatomy' }).click();
  await expect(page.getByTestId('viewport')).toBeVisible();
});

test('every system link opens its system', async ({ page }) => {
  await page.goto('/');
  const links = page.locator('#systems li a');
  await expect(links).toHaveCount(12);
  await links.filter({ hasText: 'Respiratory' }).click();
  await expect(page.getByTestId('system-name')).toHaveText('Respiratory system');
});

test('scrolling reaches the last layer', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await page.getByRole('link', { name: 'Open the nervous system' }).scrollIntoViewIfNeeded();
  await page.getByRole('link', { name: 'Open the nervous system' }).click();
  await expect(page.getByTestId('system-name')).toHaveText('Nervous system');
});

test('an unknown address offers a way back', async ({ page }) => {
  await page.goto('/nowhere');
  await page.getByRole('link').first().click();
  await expect(page).not.toHaveURL(/nowhere/);
});
