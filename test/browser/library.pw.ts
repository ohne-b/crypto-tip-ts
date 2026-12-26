import { expect, test } from '@playwright/test';
import { serve, site } from './site';

test('legacy saved looks remain usable alongside duplicates and corrupt rows', async ({ page }) => {
  await serve(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      'tipcard-looks',
      JSON.stringify([
        { title: 'Amber', config: { color: '#123456' } },
        { title: 'Old look', config: { color: '#628918', wave: true, buttonStyle: 'icon' } },
        { title: 'Old look', config: { color: '#336699' } },
        { title: 'Invalid', config: 'broken' },
        { title: 'Spare', config: { color: '#336699' } },
      ]),
    );
  });
  await page.goto(site);
  const library = page.getByRole('region', { name: 'Template library' });
  await expect(library.getByRole('button', { name: 'Apply Amber' })).toHaveCount(1);
  await library.getByRole('button', { name: 'Saved', exact: true }).click();
  await expect(library.locator('.apply')).toHaveText(['Old look', 'Spare']);
  await library.getByRole('button', { name: 'Apply Old look' }).click();
  await page.getByRole('navigation', { name: 'Editor' }).getByRole('button', { name: 'Content' }).click();
  await expect(page.getByRole('switch', { name: 'Icon only' })).toBeChecked();
  await expect(page.getByRole('combobox', { name: 'Style', exact: true })).toHaveValue('filled');
});
