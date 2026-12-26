import { expect, test } from '@playwright/test';
import { pack } from '../../src/renderer/config';
import { serve, site } from './site';

const wallets = [
  { name: 'Test token', symbol: 'TOK', network: 'Example', address: 'demo-00000001', memo: ' 00123 ' },
  { name: 'Test token', symbol: 'TOK', network: 'Example Two', address: 'demo-00000002' },
];
test('shared cards stay independent of private drafts and show the selected address and exact memo', async ({
  page,
}) => {
  await serve(page);
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw Error('Storage unavailable');
    };
    Storage.prototype.setItem = () => {
      throw Error('Storage unavailable');
    };
  });
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(site + '#give=' + pack({ wallets, title: 'Public card' }));
  await expect(page).toHaveTitle('Public card · tip-ts');
  await expect(page.locator('header')).toHaveCount(0);
  await expect(page.locator('.donor code').first()).toHaveText(wallets[0].address);
  await page.getByLabel('Copy full memo or tag').click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(wallets[0].memo);
  await page.locator('[data-act=choose]').click();
  await page.getByRole('button', { name: /Example Two/ }).click();
  await expect(page.locator('summary')).toContainText('Example Two');
  await expect(page.getByLabel('Copy full memo or tag')).toHaveCount(0);
  await page.locator('summary').click();
  await expect(page.locator('code')).toHaveText(wallets[1].address);
  await page.goto(site + '#give=bad');
  await expect(page.locator('tip-ts')).toHaveCount(0);
  await expect(page.getByRole('heading')).toContainText('link is invalid');
  await page.goto(site + '#give=' + pack({ wallets: [{ ...wallets[0], address: 'x-not-a-wallet-1' }] }));
  await expect(page.locator('tip-ts')).toHaveCount(0);
});
