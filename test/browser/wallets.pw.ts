import { expect, type Page, test } from '@playwright/test';
import { serve, site } from './site';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const stored = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('tipcard-v1') ?? '{"wallets":[]}').wallets);

test.beforeEach(async ({ page }) => {
  await serve(page);
  await page.goto(site);
});

test('keyboard search, validation and custom color keep the whole destination', async ({ page }) => {
  await button(page, 'Add wallet').click();
  const search = page.getByLabel('Find a currency');
  await search.fill('USDC Base');
  await search.press('ArrowDown');
  const first = page.getByRole('button', { name: /USD Coin USDC · Base/ }).first();
  await expect(first).toBeFocused();
  await first.press('ArrowUp');
  await expect(search).toBeFocused();
  await search.press('Enter');
  const address = page.getByLabel('Public receiving address');
  await expect(address).toBeFocused();
  await expect(page.getByLabel('Network', { exact: true })).toHaveValue('Base');
  for (const invalid of ['x'.repeat(513), 'synthetic-line-1\nsynthetic-line-2']) {
    await address.fill(invalid);
    await button(page, 'Save wallet').click();
    await expect(page.getByRole('alert')).toContainText('public address');
    await expect(address).toHaveValue(invalid);
    expect(await stored(page)).toEqual([]);
  }
  await address.fill('synthetic-CaseSensitive-01');
  const memo = page.getByLabel('Memo or destination tag');
  await memo.fill('0000\n41');
  await button(page, 'Save wallet').click();
  await expect(page.getByRole('alert')).toContainText('memo');
  await memo.fill('000041');
  await page.getByLabel('Custom wallet color').check();
  await page.getByLabel('Wallet hex').fill('#fafe');
  await button(page, 'Save wallet').click();
  await expect(page.getByRole('alert')).toContainText('hex color');
  await page.getByLabel('Wallet hex').fill('#beefa0');
  await button(page, 'Save wallet').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await stored(page)).toEqual([
    {
      name: 'USD Coin',
      symbol: 'USDC',
      network: 'Base',
      address: 'synthetic-CaseSensitive-01',
      memo: '000041',
      color: '#BEEFA0',
    },
  ]);
  await button(page, 'Add wallet').click();
  await search.fill('USDC Base');
  await expect(first).toBeDisabled();
});

const rows = [
  'BTC,Bitcoin,synthetic-test-bitcoin',
  'USDC,Base,synthetic-test-base,000072,#BADEAF',
  'USDC,Ethereum,synthetic-test-ethereum',
];

test('paste, review and add multiple wallets in a single undo step', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await button(page, 'Add wallet').click();
  await button(page, 'Paste list').click();
  const field = page.getByLabel('Wallet list');
  await expect(field).toBeFocused();
  await field.fill([...rows, rows[1], 'wrong,network,synthetic-test'].join('\n'));
  await button(page, 'Review wallets').click();
  const errors = page.getByRole('alert');
  await expect(errors).toContainText('Line 4');
  await expect(errors).toContainText('Line 5');
  expect(await stored(page)).toEqual([]);
  await field.fill(rows.join('\n'));
  await button(page, 'Review wallets').click();
  const list = page.getByRole('list', { name: 'Wallets to add' });
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await expect(list).toContainText('synthetic-test-ethereum');
  await expect(list).toContainText('000072');
  await expect(list).toContainText('#BADEAF');
  expect(await stored(page)).toEqual([]);
  await button(page, 'Edit list').click();
  await expect(field).toHaveValue(rows.join('\n'));
  await button(page, 'Review wallets').click();
  await button(page, 'Add 3 wallets').click();
  const saved = await stored(page);
  expect(saved).toHaveLength(3);
  expect(saved[0].address).toBe('synthetic-test-bitcoin');
  expect(saved[1].memo).toBe('000072');
  await page.keyboard.press('Control+z');
  expect(await stored(page)).toEqual([]);
  await page.keyboard.press('Control+Shift+z');
  expect(await stored(page)).toEqual(saved);
});

test('pasting from export resumes export with only the reviewed wallets', async ({ page }) => {
  await button(page, 'Export').click();
  await button(page, 'Paste list').click();
  await page.getByLabel('Wallet list').fill(rows.join('\n'));
  await button(page, 'Review wallets').click();
  await button(page, 'Continue to export').click();
  await expect(page.getByLabel('Export code')).toBeVisible();
  expect(await stored(page)).toHaveLength(3);
});
