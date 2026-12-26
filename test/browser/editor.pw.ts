import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { serve, site } from './site';

const address = 'demo-base-public-1234567';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function choose(page: Page) {
  await page.getByLabel('Find a currency').fill('USDC Base');
  await page
    .getByRole('button', { name: /USD Coin USDC · Base/ })
    .first()
    .click();
  await page.getByLabel('Public receiving address').fill(address);
  await page.getByLabel('Memo or destination tag').fill('000007');
}
async function download(page: Page, name: string) {
  const event = page.waitForEvent('download');
  await button(page, name).click();
  const file = await event;
  return readFile(await file.path());
}
test.beforeEach(async ({ page }) => {
  await serve(page);
  await page.goto(site);
});
test('real wallet replaces samples, exports and embedded button works', async ({ page }) => {
  await button(page, 'Export').click();
  await choose(page);
  await button(page, 'Continue to export').click();
  const html = page.getByLabel('Export code');
  await expect(html).toHaveValue(/studio.test\/tip-ts\/embed.html#/);
  await expect(html).not.toHaveValue(/not-a-wallet/);
  await page.getByLabel('Display').selectOption({ label: 'Tip button' });
  await page.getByText('Web component', { exact: true }).click();
  const component = page.getByLabel('Web component code');
  await expect(component).toHaveValue(/studio.test\/tip-ts\/tip-ts.js/);
  const markup = await component.inputValue();
  expect(markup).toContain('<tip-button');
  const standalone = (await download(page, 'Save standalone HTML')).toString();
  await page.getByRole('combobox', { name: 'Script', exact: true }).selectOption({ label: 'Self-hosted' });
  const runtime = await download(page, 'Save JS');
  expect(runtime.toString()).not.toContain(address);
  await page.locator('dialog').getByText('README', { exact: true }).click();
  await page.getByLabel('Include copyable addresses').check();
  await expect(html).toHaveValue(/000007/);
  expect((await download(page, 'Save SVG')).toString()).toContain('Address QR code');
  expect((await download(page, 'Save PNG')).toString('ascii', 1, 4)).toBe('PNG');
  await page.locator('dialog').getByText('QR code', { exact: true }).click();
  expect((await download(page, 'Save SVG')).toString()).toContain('Address QR code');
  await button(page, 'Link').click();
  const link = await html.inputValue();
  await button(page, 'README badge').click();
  await expect(html).toHaveValue(/tip-badge.svg/);
  const badge = (await download(page, 'Save badge')).toString();
  expect(badge).toContain('Leave a tip');
  expect(badge).not.toContain(address);
  await page.goto(link);
  await expect(page.locator('.donor tip-ts')).toBeVisible();
  await expect(page.locator('header')).toHaveCount(0);
  for (const data of [markup, standalone]) {
    await page.goto('about:blank');
    await page.setContent(data);
    await button(page, 'Leave a tip').click();
    await expect(page.locator('tip-ts')).toBeVisible();
    await page.getByLabel(/Enlarge QR/).click();
    await expect(page.getByText(address, { exact: true })).toBeVisible();
  }
});
test('copy and memo feedback follow the actual clipboard write', async ({ page }) => {
  await button(page, 'Add wallet').click();
  await choose(page);
  await button(page, 'Save wallet').click();
  for (const [act, value] of [
    ['copy', address],
    ['memo', '000007'],
  ]) {
    await page.locator('[data-act="' + act + '"]').click();
    const feedback = page.locator('[data-feedback="' + act + '"][data-copied]');
    await expect(feedback.locator('rect')).toHaveCSS('animation-name', 'copy-tick-front');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(value);
  }
  await page.reload();
  await expect(page.locator('.face svg').first()).toHaveAttribute('aria-label', /USDC/);
  await button(page, 'Button').click();
  await page.getByLabel('Tip button label').fill('Buy a pretzel');
  await button(page, 'Buy a pretzel').click();
  await expect(page.locator('tip-button dialog[open]')).toBeVisible();
});
test('styles, undo, focus mode and saved projects', async ({ page }) => {
  await button(page, 'View all').click();
  await expect(page.locator('.look')).toHaveCount(17);
  await page.locator('.look').getByText('Carbon').click();
  await button(page, 'Contours').click();
  await expect(button(page, 'Contours')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Undo').click();
  await expect(button(page, 'Contours')).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'Redo').click();
  await page.keyboard.press('f');
  await expect(page.locator('aside')).toBeHidden();
  await page.keyboard.press('Escape');
  await button(page, 'Donation card').click();
  await page.getByLabel('Project name').fill('Tools');
  await button(page, 'Duplicate').click();
  await expect(page).toHaveURL(/project=p/);
  await expect(button(page, 'Tools copy')).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.getByLabel('Search settings').fill('spacing');
  await page.getByText(/Size, padding/).click();
  await expect(page.locator('details#frame')).toHaveAttribute('open', '');
});
test('file editor opens and exports without a network', async ({ page }) => {
  await page.unrouteAll();
  await page.context().setOffline(true);
  await page.goto(pathToFileURL('dist/offline.html').href);
  await expect(page.locator('.face')).toBeVisible();
  await button(page, 'Export').click();
  await choose(page);
  await button(page, 'Continue to export').click();
  await expect(button(page, 'Save standalone HTML')).toBeVisible();
  await expect(button(page, 'Save JS')).toBeHidden();
  await page.getByText('Web component', { exact: true }).click();
  await expect(page.getByLabel('Export code')).toHaveValue(/\.\/tip-ts.js/);
  const standalone = await download(page, 'Save standalone HTML');
  expect(standalone.toString()).toContain(address);
});
test('gallery preserves selection and opens an independent template project', async ({ page }) => {
  await button(page, 'View all').click();
  const item = page.locator('.look').first();
  await button(page, 'Preview Amber with BTC').click();
  await expect(item.locator('a')).toHaveAttribute('href', '?style=amber&coin=BTC');
  await page.getByRole('dialog').getByText('README', { exact: true }).click();
  await expect(button(page, 'Preview Amber with BTC')).toHaveAttribute('aria-pressed', 'true');
  await item.locator('a').click();
  await expect(page.locator('.face svg').first()).toHaveAttribute('aria-label', /Bitcoin/);
  await expect(button(page, 'Amber').first()).toBeVisible();
});
test('Ember opens the compact Monero card with a transparent QR background', async ({ page }) => {
  await button(page, 'View all').click();
  await page.getByRole('link', { name: 'Open Ember draft' }).click();
  const card = page.locator('.face svg').first();
  await expect(card).toHaveAttribute('viewBox', '0 0 400 240');
  await expect(card).toHaveAttribute('aria-label', /^Monero/);
  const qr = card.locator('svg[aria-label="Address QR code"]');
  await expect(qr).toHaveAttribute('width', '147');
  await expect(qr.locator('rect')).toHaveAttribute('fill-opacity', '0');
});
test('clipboard denial shows selectable full text', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    document.execCommand = () => false;
  });
  await page.locator('[data-act=copy]').click();
  await expect(page.getByRole('alert')).toContainText('Clipboard unavailable');
  await expect(page.locator('.full')).toContainText('-not-a-wallet-');
  await expect(page.locator('[data-copied]')).toHaveCount(0);
});
test('editor and wallet flow fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, 'Export').click();
  await choose(page);
  await button(page, 'Continue to export').click();
  await expect(page.getByLabel('Export code')).toBeVisible();
  await button(page, 'Close').click();
  for (const width of [320, 390, 768, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: width < 500 ? 740 : 900 });
    for (const name of ['Content', 'QR code', 'Wallets', 'Design']) {
      await page.locator('nav').getByText(name, { exact: true }).click();
      expect(await page.locator('.inspector').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(
        2,
      );
      expect(await page.locator('.app').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2);
    }
  }
});

test('phone search opens the requested export even after adding a first wallet', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await button(page, 'Find a setting').click();
  const search = page.getByLabel('Search settings');
  await search.fill('shields');
  await search.press('Enter');
  await choose(page);
  await button(page, 'Continue to export').click();
  await expect(page.getByLabel('Export code')).toHaveValue(/img.shields.io/);
  await button(page, 'Close').click();
  await button(page, 'Find a setting').click();
  await search.fill('jsx');
  await search.press('Enter');
  await expect(page.getByLabel('Export code')).toHaveValue(/export default function TipCard/);
  await button(page, 'Close').click();
  await button(page, 'Export').click();
  await expect(button(page, 'Copy HTML')).toBeVisible();
});
