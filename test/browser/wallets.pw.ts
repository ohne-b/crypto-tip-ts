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

test('wallet order, default choice and edits preserve the selected network', async ({ page }) => {
  await button(page, 'Add wallet').click();
  await button(page, 'Paste list').click();
  await page.getByLabel('Wallet list').fill(rows.join('\n'));
  await button(page, 'Review wallets').click();
  await button(page, 'Add 3 wallets').click();

  await page.locator('nav').getByText('Wallets', { exact: true }).click();
  const list = page.getByRole('list', { name: 'Wallet order' });
  const base = list.getByRole('listitem').filter({ hasText: 'Base' });
  const bitcoin = list.getByRole('listitem').filter({ hasText: 'Bitcoin' });
  const ethereum = list.getByRole('listitem').filter({ hasText: 'Ethereum' });
  const select = base.getByRole('button', { name: /USDC.*Base/ });
  await select.click();
  await expect(base).toContainText('synthetic-test-base');
  await expect(base).toContainText('000072');
  await expect(base).toContainText('#BADEAF');
  await button(page, 'Make default').click();
  await expect(base).toContainText('Default');
  await expect(select).toBeFocused();
  expect((await stored(page))[0].network).toBe('Base');

  await ethereum.getByRole('button', { name: 'Move up' }).press('Enter');
  await expect(ethereum.getByRole('button', { name: 'Move up' })).toBeFocused();
  expect((await stored(page))[1].network).toBe('Ethereum');
  await expect(select).toHaveAttribute('aria-pressed', 'true');
  await ethereum.getByRole('button', { name: 'Move down' }).click();
  expect((await stored(page))[2].network).toBe('Ethereum');
  await expect(ethereum.getByRole('button', { name: /USDC.*Ethereum/ })).toBeFocused();

  await base.getByRole('button', { name: 'Edit USDC' }).click();
  await expect(page.getByLabel('Wallet hex')).toHaveValue('#BADEAF');
  await page.getByLabel('Custom wallet color').uncheck();
  await page.getByLabel('Network', { exact: true }).fill('ethereum');
  await button(page, 'Save changes').click();
  await expect(page.getByRole('alert')).toContainText('already in your project');
  await page.getByLabel('Network', { exact: true }).fill('Base');
  await page.getByLabel('Memo or destination tag').fill('000073');
  await button(page, 'Save changes').click();
  await expect(base).toContainText('000073');
  await expect(base).not.toContainText('#BADEAF');

  await bitcoin.getByRole('button', { name: 'Edit BTC' }).click();
  await button(page, 'Remove wallet').click();
  await expect(page.getByRole('dialog')).toContainText('synthetic-test-bitcoin');
  await expect(button(page, 'Cancel')).toBeFocused();
  await button(page, 'Cancel').click();
  expect(await stored(page)).toHaveLength(3);
  await button(page, 'Remove wallet').click();
  await button(page, 'Remove').click();
  await expect(select).toHaveAttribute('aria-pressed', 'true');
  expect(await stored(page)).toHaveLength(2);
  await page.keyboard.press('Control+z');
  expect(await stored(page)).toHaveLength(3);
  await page.reload();
  await expect(page.locator('.face svg').first()).toHaveAttribute('aria-label', /Base/);
});

test('filtering on a phone finds long custom wallets without clipping the inspector', async ({ page }) => {
  const longAddress = 'synthetic-' + 'w'.repeat(480);
  await page.evaluate((address) => {
    localStorage.setItem(
      'tipcard-v1',
      JSON.stringify({
        wallets: Array.from({ length: 6 }, (_, index) => ({
          symbol: 'SYNTHETIC-TOKEN' + index,
          network: 'very-long-custom-network-' + 'm'.repeat(22),
          name: 'Synthetic coin',
          address: index === 4 ? address : 'synthetic-wallet-' + index,
          memo: '2'.repeat(128),
        })),
      }),
    );
  }, longAddress);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.reload();
  await page.locator('nav').getByText('Wallets', { exact: true }).click();
  const search = page.getByLabel('Filter wallets');
  await search.fill('wwww');
  const list = page.getByRole('list', { name: 'Wallet order' });
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await list.getByRole('button', { name: /^SYNTHETIC-TOKEN4/ }).click();
  await expect(list).toContainText(longAddress);
  await button(page, 'Make default').click();
  await expect(search).toHaveValue('');
  await expect(list.getByRole('listitem')).toHaveCount(6);
  expect((await stored(page))[0].address).toBe(longAddress);
  expect(await page.locator('.inspector').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2);
  await search.fill('unknown');
  await button(page, 'Clear filter').click();
  await expect(list.getByRole('listitem')).toHaveCount(6);
});

test('keyboard users can reach paste or custom assets without tabbing through the catalog', async ({
  page,
}) => {
  await button(page, 'Add wallet').click();
  const search = page.getByLabel('Find a currency');
  await expect(search).toBeFocused();
  await search.press('Tab');
  const currencies = page.getByRole('toolbar', { name: 'Currencies' });
  await expect(currencies.getByRole('button').first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(currencies.getByRole('button').nth(1)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Custom asset')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button(page, 'Paste list')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Wallet list')).toBeFocused();
  await button(page, 'Currencies').click();
  await expect(search).toBeFocused();
  await button(page, 'Show more').click();
  await expect(currencies.getByRole('button').nth(40)).toBeFocused();
});

test('Enter picks the first available network if a currency already has a wallet', async ({ page }) => {
  const add = button(page, 'Add wallet');
  const search = page.getByLabel('Find a currency');
  await add.click();
  await search.fill('USDC');
  await search.press('Enter');
  const network = page.getByLabel('Network', { exact: true });
  const first = await network.inputValue();
  await page.getByLabel('Public receiving address').fill('synthetic-usdc-address-01');
  await button(page, 'Save wallet').click();
  await add.click();
  await search.fill('USDC');
  await search.press('Enter');
  await expect(page.getByLabel('Public receiving address')).toBeFocused();
  expect(await network.inputValue()).not.toBe(first);
});
