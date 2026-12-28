import { expect, loaded, test } from './fixtures';

const still = (page) => page.waitForTimeout(1500);

/** Checks that each step changes the picture. */
const watch = async (page) => {
  await page.goto('/explore');
  await loaded(page);
  await still(page);
  const canvas = page.getByTestId('viewport').locator('canvas');
  let last = await canvas.screenshot();
  return async () => {
    await still(page);
    const now = await canvas.screenshot();
    expect(now.equals(last)).toBe(false);
    last = now;
  };
};
const openSection = (page) => page.getByRole('toolbar').getByRole('button', { name: 'Section' }).click();

test('a section cuts the body and follows the slider', async ({ page }) => {
  const changed = await watch(page);
  await openSection(page);
  const panel = page.getByTestId('section');
  await expect(panel).toContainText('not a scan');
  await changed();
  await panel.getByRole('slider').focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
  await changed();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await panel.getByRole('button', { name: 'Close the section' }).click();
  await expect(panel).toHaveCount(0);
});

test('the plane can be changed and reversed, and the shortcut closes it', async ({ page }) => {
  const changed = await watch(page);
  await openSection(page);
  const panel = page.getByTestId('section');
  await panel.getByRole('button', { name: 'Transverse' }).click();
  await expect(panel.getByRole('button', { name: 'Transverse' })).toHaveAttribute('aria-pressed', 'true');
  await changed();
  await panel.getByRole('button', { name: 'Cut from the other side' }).click();
  await changed();
  await page.keyboard.press('c');
  await expect(panel).toHaveCount(0);
});

test('a structure exposed by the cut can be selected', async ({ page }) => {
  await page.goto('/explore?structure=heart');
  await loaded(page);
  await openSection(page);
  await page.getByTestId('section').getByRole('button', { name: 'Add all systems' }).click();
  await loaded(page);
  await still(page);
  // The heart is framed in the middle, behind muscle and bone that the cut removed.
  const box = await page.getByTestId('viewport').locator('canvas').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + (box.height - 184) / 2);
  await expect(page).toHaveURL(/structure=(?!heart)/);
});
