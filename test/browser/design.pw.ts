import { expect, type Page, test } from '@playwright/test';
import { serve, site } from './site';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
test.beforeEach(async ({ page }) => {
  await serve(page);
  await page.goto(site);
});

test('only visible template previews render on startup and scrolling loads the rest', async ({ page }) => {
  const previews = page.locator('.library .thumb img');
  await expect(previews.first()).toHaveAttribute('src', /^blob:/);
  await expect(previews.last()).not.toHaveAttribute('src');
  await expect(page.locator('.templates img[src]')).toHaveCount(0);
  await previews.last().scrollIntoViewIfNeeded();
  await expect(previews.last()).toHaveAttribute('src', /^blob:/);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.templates img').first()).toHaveAttribute('src', /^blob:/);
});

test('canvas handles support pointer, keyboard, undo and locked proportions', async ({ page }) => {
  const handle = button(page, 'Resize bottom right corner');
  const face = page.locator('.face > svg');
  const size = () => face.getAttribute('viewBox');
  expect(await size()).toBe('0 0 480 300');
  await handle.press('ArrowRight');
  expect(await size()).toBe('0 0 481 300');
  await button(page, 'Undo').click();
  await page.keyboard.press('1');
  await expect(page.locator('.percent')).toHaveText('100%');
  const box = (await handle.boundingBox())!;
  const x = box.x + 12;
  const y = box.y + 12;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 32, y + 20, { steps: 5 });
  await page.mouse.up();
  expect(await size()).toBe('0 0 544 340');
  await page.keyboard.press('Control+z');
  expect(await size()).toBe('0 0 480 300');
  await page.locator('#frame summary').click();
  await button(page, 'Lock aspect ratio').click();
  await handle.press('Shift+ArrowDown');
  expect(await size()).toBe('0 0 496 310');
  await button(page, 'Resize handles').click();
  await expect(handle).toBeHidden();
  await page.getByLabel('Custom preview background').fill('#561145');
  await expect(page.locator('.canvas')).toHaveCSS('background-color', 'rgb(86, 17, 69)');
});

test('template favorites and exported designs survive reload without leaking project data', async ({
  page,
}) => {
  const shelf = page.getByRole('region', { name: 'Template library' });
  await shelf.getByRole('button', { name: 'Star Tidal' }).click();
  await page.reload();
  await button(page, 'Starred').click();
  await expect(shelf.locator('.sample')).toHaveCount(1);
  await button(page, 'Apply Tidal').click();
  await button(page, 'Radial').click();
  await button(page, 'Lilac palette').click();
  await button(page, 'Terrazzo').click();
  await page.locator('#ink summary').click();
  await page.getByLabel('Heading hex').fill('#afe');
  await page.getByLabel('Heading hex').press('Enter');
  await expect(page.getByLabel('Heading hex')).toHaveValue('AAFFEE');
  await expect(page.locator('.face > svg')).toHaveAttribute('aria-label', /Support this project/);
  await expect(page.locator('.face radialGradient')).toHaveCount(1);
  await button(page, 'Save as template').click();
  await page.getByLabel('Template name').fill('Flamingo');
  await button(page, 'Save template').click();
  await button(page, 'View all').click();
  const download = page.waitForEvent('download');
  await button(page, 'Download Flamingo').click();
  const path = await (await download).path();
  const text = await (await import('node:fs/promises')).readFile(path, 'utf8');
  expect(text).not.toMatch(/wallets|not-a-wallet|Support this project/);
  expect(text).toContain('#AAFFEE');
  expect(text).toContain('"terrazzo"');
  await button(page, 'Remove Flamingo').click();
  await button(page, 'Confirm removal of Flamingo').click();
  await page.locator('dialog input[type="file"]').setInputFiles(path);
  await expect(button(page, 'Download Flamingo')).toBeVisible();
  await page.getByRole('dialog').getByText('Flamingo', { exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('layout, typography and independent button styles restore after reload', async ({ page }) => {
  await button(page, 'Layout: Left').click();
  await expect(page.getByRole('button', { name: 'Layout: Left' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Control+k');
  const search = page.getByLabel('Search settings');
  await search.fill('fonts');
  await search.press('Enter');
  await page.getByLabel('Heading font').selectOption('serif');
  await page.getByLabel('Body font').selectOption('mono');
  await button(page, 'UPPER').click();
  await page.locator('#type summary').click();
  await page.getByLabel('Tracking value').fill('12');
  await page.getByLabel('Tracking value').blur();
  await page.keyboard.press('Control+k');
  await search.fill('button website');
  await search.press('Enter');
  await button(page, 'Wallet').click();
  await button(page, 'Large').click();
  await page.getByLabel('Button hex', { exact: true }).fill('112233');
  await page.getByLabel('Button hex', { exact: true }).press('Enter');
  const trigger = button(page, 'Leave a tip');
  await expect(trigger).toHaveCSS('background-color', 'rgb(17, 34, 51)');
  await page.reload();
  await button(page, 'Button').click();
  await expect(trigger).toHaveCSS('font-size', '19px');
  await expect(trigger).toHaveCSS('background-color', 'rgb(17, 34, 51)');
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem('tipcard-v1')!));
  expect(draft).toMatchObject({
    qrPosition: 'left',
    typeface: 'serif',
    bodyTypeface: 'mono',
    titleSpacing: 12,
    titleCase: 'upper',
    triggerIcon: 'wallet',
  });
  await button(page, 'Reset Button color').click();
  await expect(trigger).toHaveCSS('background-image', /linear-gradient/);
});
