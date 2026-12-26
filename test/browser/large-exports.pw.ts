import { pathToFileURL } from 'node:url';
import { expect, type Locator, test } from '@playwright/test';

async function previewURL(image: Locator) {
  await expect(image).toHaveAttribute('src', /^blob:/);
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
    .toBe(true);
  return image.evaluate((img: HTMLImageElement) => img.src);
}

test('offline README previews release replaced and closed SVGs', async ({ page }) => {
  await page.context().setOffline(true);
  await page.addInitScript(() => {
    const wallets = Array.from({ length: 64 }, (_, i) => ({
      name: 'Test asset',
      symbol: 'TEST',
      network: 'Network ' + i,
      address: 'demo-public-' + i,
    }));
    localStorage.setItem('tipcard-v1', JSON.stringify({ wallets }));
  });
  await page.goto(pathToFileURL('dist/offline.html').href);
  const released = await page.evaluateHandle(() => {
    const seen = new Set<string>();
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL = (url) => {
      seen.add(url);
      revoke(url);
    };
    return seen;
  });
  const revoked = (url: string) => released.evaluate((set, key) => set.has(key), url);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('README').click();
  const canvas = page.getByAltText('README preview');
  const first = await previewURL(canvas);
  await button('Stack all').click();
  await expect(canvas).not.toHaveAttribute('src', first);
  const stacked = await previewURL(canvas);
  expect(await revoked(first)).toBe(true);
  expect(await canvas.evaluate((img: HTMLImageElement) => img.naturalHeight)).toBeGreaterThan(8192);

  await button('Export').click();
  const preview = page.getByAltText('Export preview');
  const all = await previewURL(preview);
  await expect(page.getByText('This image is too tall', { exact: false })).toBeVisible();
  await page.getByLabel('Export wallet').selectOption('63');
  await expect(preview).not.toHaveAttribute('src', all);
  const one = await previewURL(preview);
  expect(await revoked(all)).toBe(true);
  await expect(button('Save PNG')).toBeEnabled();

  await button('Close').click();
  expect(await revoked(one)).toBe(true);
  expect(await revoked(stacked)).toBe(false);
  await button('Card').click();
  expect(await revoked(stacked)).toBe(true);
});
