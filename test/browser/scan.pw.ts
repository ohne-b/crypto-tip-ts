import { pathToFileURL } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { serve, site } from './site';

async function openScan(page: Page) {
  await page.getByRole('navigation', { name: 'Editor' }).getByRole('button', { name: 'QR code' }).click();
  return page.getByRole('region', { name: 'QR scan test' });
}

test('the offline editor decodes the card, popup and standalone file at their own sizes', async ({
  page,
}) => {
  await page.context().setOffline(true);
  await page.goto(pathToFileURL('dist/offline.html').href);
  const panel = await openScan(page);
  await panel.getByRole('button', { name: 'Test all 4 wallets' }).click();
  await expect(panel.getByText('Match', { exact: true })).toHaveCount(4);
  await expect(panel.getByRole('listitem').first()).toContainText('170 px');
  await page.getByRole('button', { name: 'On click', exact: true }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Test scan' }).click();
  await expect(panel.getByRole('listitem')).toContainText(/300 px.*Match/);
  await page.locator('.modeBar').getByRole('button', { name: 'QR code' }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Test scan' }).click();
  await expect(panel.getByRole('listitem')).toContainText(/[67]\d\d px.*Match/);
});

test('the checker reads the transparent QR over each actual wallet color', async ({ page }) => {
  await serve(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      'tipcard-v1',
      JSON.stringify({
        wallets: [
          {
            symbol: 'ETH',
            network: 'Ethereum',
            name: 'Ethereum',
            address: 'synthetic-eth-001',
            memo: '001200',
            color: '#FFFFFF',
          },
          {
            symbol: 'BTC',
            network: 'Bitcoin',
            name: 'Bitcoin',
            address: 'synthetic-btc-002',
            color: '#000000',
          },
        ],
        finish: 'solid',
        style: 'plain',
        qrOpacity: 0,
        qrInk: '#000000',
        qrEyeColor: '#000000',
      }),
    );
  });
  await page.goto(site);
  const panel = await openScan(page);
  await panel.getByRole('button', { name: 'Test all 2 wallets' }).click();
  await expect(panel.getByRole('listitem').first()).toContainText(/ETH.*Match/);
  await expect(panel.getByRole('listitem').last()).toContainText(/BTC.*Unreadable/);
  await expect(panel.getByRole('status')).toContainText('more contrast');
  await page.getByRole('button', { name: 'Make opaque' }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Test all 2 wallets' }).click();
  await expect(panel.getByText('Match', { exact: true })).toHaveCount(2);
});

test('a readable QR for a different wallet fails the exact address check', async ({ page }) => {
  await serve(page);
  await page.goto(site);
  const panel = await openScan(page);
  await page.evaluate(() => {
    // Replay the first wallet's pixels while the second wallet is selected.
    const read = CanvasRenderingContext2D.prototype.getImageData;
    let first: ImageData;
    CanvasRenderingContext2D.prototype.getImageData = function (x, y, w, h) {
      first ??= read.call(this, x, y, w, h);
      return first;
    };
  });
  const button = panel.getByRole('button', { name: 'Test scan' });
  await button.click();
  await expect(panel.getByText('Match', { exact: true })).toBeVisible();
  await page.locator('.tokens').getByRole('button', { name: 'BTC' }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(0);
  await button.click();
  await expect(panel.getByRole('status')).toContainText('Do not publish');
});

test('a wallet change discards even an unfinished batch', async ({ page }) => {
  await serve(page);
  await page.goto(site);
  const panel = await openScan(page);
  await page.evaluate(() => {
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function () {
      await decode.call(this);
      document.body.dataset.reading = 'yes';
      await new Promise<void>((resolve) =>
        window.addEventListener('release-image', () => resolve(), { once: true }),
      );
      document.body.dataset.reading = 'done';
    };
  });
  await panel.getByRole('button', { name: 'Test all 4 wallets' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-reading', 'yes');
  await page.locator('.tokens').getByRole('button', { name: 'BTC' }).click();
  await page.evaluate(() => window.dispatchEvent(new Event('release-image')));
  await expect(page.locator('body')).toHaveAttribute('data-reading', 'done');
  await expect(panel.getByRole('listitem')).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Test scan' })).toBeEnabled();
});
