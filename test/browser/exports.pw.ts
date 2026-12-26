import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { unpack } from '../../src/renderer/config';
import { serve, site } from './site';

const wallets = [
  { symbol: 'USDC', name: 'USD Coin', network: 'Base', address: 'demo-public-base-01', memo: '00073' },
  { symbol: 'USDC', name: 'USD Coin', network: 'Polygon', address: 'demo-public-polygon-02' },
];
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const exportDialog = (page: Page) => page.getByRole('dialog', { name: 'Export' });
async function open(page: Page, offline = false) {
  await page.addInitScript((wallets) => {
    localStorage.setItem('tipcard-v1', JSON.stringify({ wallets, projectName: 'Baker & Co' }));
  }, wallets);
  if (offline) await page.context().setOffline(true);
  else await serve(page);
  await page.goto(offline ? pathToFileURL('dist/offline.html').href : site);
  await button(page, 'Export').click();
}

test('wallet scope is shared by snippets, standalone files and links', async ({ page }) => {
  await open(page);
  await page.getByLabel('Export wallet').selectOption('1');
  await page.getByLabel('Only export this wallet').check();
  const code = page.getByLabel('Export code');
  const html = await code.inputValue();
  expect(unpack(html.split('embed.html#')[1].split('"')[0]).wallets).toEqual(wallets.slice(1));
  await button(page, 'Copy HTML').click();
  await expect(button(page, 'Copied')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(html);
  await button(page, 'React').click();
  await expect(code).toHaveValue(/export default function TipCard/);
  const event = page.waitForEvent('download');
  await button(page, 'Save standalone HTML').click();
  const file = await readFile(await (await event).path(), 'utf8');
  expect(file).toContain(wallets[1].address);
  expect(file).not.toContain(wallets[0].address);

  await button(page, 'Link').click();
  const link = await code.inputValue();
  expect(unpack(link.split('#give=')[1]).wallets).toEqual(wallets.slice(1));
  await page.getByLabel('Only export this wallet').uncheck();
  expect(unpack((await code.inputValue()).split('#give=')[1]).wallets).toEqual([...wallets].reverse());
  await page.getByLabel('Published editor URL').fill('https://example.test/tips/?');
  await expect(exportDialog(page).getByRole('alert')).toBeVisible();
  await expect(button(page, 'Copy link')).toHaveCount(0);
});

test('React downloads match the component and the displayed snippet', async ({ page }) => {
  await open(page);
  await button(page, 'React').click();
  for (const [display, component] of [
    ['Card', 'TipCard'],
    ['Tip button', 'TipButton'],
  ]) {
    await page.getByLabel('Display').selectOption({ label: display });
    const text = await page.getByLabel('Export code').inputValue();
    expect(text).toContain('export default function ' + component);
    const event = page.waitForEvent('download');
    await button(page, 'Save JSX').click();
    const file = await event;
    expect(file.suggestedFilename()).toBe(component + '.jsx');
    expect(await readFile(await file.path(), 'utf8')).toBe(text);
  }
});

test('clipboard failure selects the current snippet for manual copying', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    document.execCommand = () => false;
  });
  await button(page, 'Copy HTML').click();
  await expect(exportDialog(page).getByRole('alert')).toContainText('Clipboard unavailable');
  const field = page.getByLabel('Export code');
  await expect(field).toBeFocused();
  expect(await field.evaluate((el: HTMLTextAreaElement) => el.selectionEnd - el.selectionStart)).toBe(
    (await field.inputValue()).length,
  );
  await button(page, 'React').click();
  await expect(exportDialog(page).getByRole('alert')).toHaveCount(0);
});

test('offline ZIP works without external assets and respects the selected groups', async ({ page }) => {
  await open(page, true);
  await button(page, 'Bundle').click();
  const zip = button(page, 'Save ZIP');
  for (const label of ['Standalone card', 'README image', 'QR codes']) {
    await page.getByLabel(label, { exact: true }).uncheck();
  }
  await expect(zip).toBeDisabled();
  await page.getByLabel('Standalone card', { exact: true }).check();
  await page.getByLabel('QR codes', { exact: true }).check();
  const event = page.waitForEvent('download');
  await zip.click();
  const file = await event;
  expect(file.suggestedFilename()).toBe('tip-baker-co.zip');
  const files = unzipSync(await readFile(await file.path()));
  expect(Object.keys(files).sort()).toEqual([
    'index.html',
    'qr/01-qr-usdc-base.svg',
    'qr/02-qr-usdc-polygon.svg',
    'qr/wallets.txt',
  ]);
  expect(strFromU8(files['qr/wallets.txt'])).toContain('Memo or tag 00073');
  await page.goto('about:blank');
  await page.setContent(strFromU8(files['index.html']));
  await expect(page.locator('tip-ts')).toBeVisible();
  await page.locator('[data-act=choose]').click();
  await page.getByRole('button', { name: /Polygon/ }).click();
  await expect(page.locator('.face svg').first()).toHaveAttribute('aria-label', /Polygon/);
});

test('export destinations and review fit narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await open(page);
  const dialog = exportDialog(page);
  for (const name of ['Website', 'README', 'QR code', 'Link', 'Bundle']) {
    await dialog.getByRole('button', { name, exact: true }).click();
    await dialog.locator('summary').first().click();
    await expect(dialog.getByText(wallets[0].address, { exact: true })).toBeVisible();
    expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2);
    await dialog.locator('summary').first().click();
  }
});

test('stacked README exports keep Markdown, PNG limits and image dimensions in sync', async ({ page }) => {
  await open(page);
  await exportDialog(page).getByRole('button', { name: 'README', exact: true }).click();
  const target = page.getByLabel('Export wallet');
  const resolution = page.getByLabel('PNG resolution');
  await resolution.selectOption('8');
  await target.selectOption({ label: 'Stack all wallets' });
  await expect(resolution).toHaveValue('6');
  await page.getByLabel('Include copyable addresses').check();
  const code = await page.getByLabel('Export code').inputValue();
  expect(code).toContain('(./donate.svg)');
  for (const w of wallets) expect(code).toContain(w.address);
  expect(code).toContain('00073');
  await resolution.selectOption('1');
  const event = page.waitForEvent('download');
  await button(page, 'Save PNG').click();
  const file = await event;
  expect(file.suggestedFilename()).toBe('donate.png');
  const png = await readFile(await file.path());
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([480, 614]);
});
