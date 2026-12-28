import { expect, loaded, test } from './fixtures';

const chest = async (page) => {
  const box = await page.getByTestId('viewport').locator('canvas').boundingBox();
  return [box.x + box.width * 0.53, box.y + box.height * 0.27];
};

test('clicking the body selects a structure, and hiding it uncovers what is behind', async ({ page }) => {
  await page.goto('/explore');
  await loaded(page);
  await page.waitForTimeout(1500); // let the opening camera move finish
  await page.mouse.click(...await chest(page));
  const name = page.getByTestId('unit-name');
  await expect(name).toBeVisible();
  const first = await name.textContent();
  await expect(page).toHaveURL(/structure=/);
  await page.keyboard.press('h');
  await expect(page.getByText(/\d+ hidden/)).toBeVisible();
  await page.mouse.click(...await chest(page));
  await expect(name).toBeVisible();
  expect(await name.textContent()).not.toBe(first);
});

test('dragging turns the body without selecting anything', async ({ page }) => {
  await page.goto('/explore');
  await loaded(page);
  await page.waitForTimeout(1500);
  const canvas = page.getByTestId('viewport').locator('canvas');
  const before = await canvas.screenshot();
  const [x, y] = await chest(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 180, y, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(1000);
  expect((await canvas.screenshot()).equals(before)).toBe(false);
  await expect(page.getByTestId('unit-name')).toHaveCount(0);
});

test('view presets and layers change the picture', async ({ page }) => {
  await page.goto('/explore');
  await loaded(page);
  await page.waitForTimeout(1500);
  const canvas = page.getByTestId('viewport').locator('canvas');
  const front = await canvas.screenshot();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(1500);
  const back = await canvas.screenshot();
  expect(back.equals(front)).toBe(false);
  await page.getByRole('button', { name: 'Skeleton', exact: true }).click();
  await loaded(page);
  await page.waitForTimeout(1500);
  expect((await canvas.screenshot()).equals(back)).toBe(false);
});

test('search by common name, isolate, label and share the link', async ({ page }) => {
  await page.goto('/explore');
  await loaded(page);
  await page.keyboard.press('/');
  await expect(page.getByPlaceholder(/search/i)).toBeFocused();
  await page.keyboard.type('voice box');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('unit-name')).toHaveText('Larynx');
  await page.getByTestId('details').getByRole('button', { name: 'Isolate' }).click();
  await expect(page.getByText('Isolated: Larynx')).toBeVisible();
  await loaded(page);
  await page.getByRole('toolbar').getByRole('button', { name: 'Labels' }).click();
  await expect(page.getByTestId('labels').getByRole('button').first()).toBeVisible();
  await page.goto(page.url());
  await expect(page.getByTestId('unit-name')).toHaveText('Larynx');
});

test('a system opens with its overview and its gaps', async ({ page }) => {
  await page.goto('/explore?system=lymphatic');
  await expect(page.getByTestId('system-name')).toHaveText('Lymphatic system');
  await expect(page.getByText('What the model leaves out')).toBeVisible();
  await page.getByTestId('details').getByRole('button', { name: /lymph node/i }).click();
  await expect(page.getByTestId('unavailable')).toBeVisible();
});

test.describe('when the network fails', () => {
  test.use({ allowErrors: true });

  test('a model that does not load can be retried', async ({ page }) => {
    await page.route('**/muscular.glb', (r) => r.abort());
    await page.goto('/explore');
    await expect(page.getByRole('alert')).toContainText('muscular model did not load');
    await page.unroute('**/muscular.glb');
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await loaded(page);
  });

  test('the catalog can be retried', async ({ page }) => {
    await page.route('**/catalog.json', (r) => r.fulfill({ status: 503 }));
    await page.goto('/explore');
    await expect(page.getByRole('alert')).toContainText('did not load');
    await page.unroute('**/catalog.json');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByTestId('viewport')).toBeVisible();
  });
});
