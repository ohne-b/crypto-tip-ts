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
