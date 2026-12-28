import { expect, test as base } from '@playwright/test';

/** Fails any test whose page logs an error or throws. Tests that provoke errors set `allowErrors`. */
export const test = base.extend({
  allowErrors: [false, { option: true }],
  page: async ({ page, allowErrors }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await use(page);
    if (!allowErrors) expect(errors).toEqual([]);
  },
});
export { expect };

export const loaded = async (page) => {
  await expect(page.getByTestId('viewport').locator('canvas')).toBeVisible();
  await expect(page.getByText(/^Loading /)).toHaveCount(0);
};
