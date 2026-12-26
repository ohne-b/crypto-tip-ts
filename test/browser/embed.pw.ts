import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import { build } from 'esbuild';
import { pack } from '../../src/renderer/config';
import { serve, site } from './site';

const label = 'Tip <here> & {now}';
const config = {
  title: 'Help "build" <test> {this}',
  buttonLabel: label,
  qrMode: 'button',
  wallets: [
    { name: 'Bitcoin', symbol: 'BTC', network: 'Bitcoin', address: 'synthetic-bitcoin-1234' },
    { name: 'Monero', symbol: 'XMR', network: 'Monero', address: 'synthetic-monero-1234', memo: '007' },
  ],
};
async function compile(source: string, name: string) {
  const bundle = await build({
    stdin: {
      contents:
        source +
        '\nimport { createRoot } from "react-dom/client";\ncreateRoot(document.body).render(<><' +
        name +
        ' className="support" style={{marginTop: 7}} title="Support our work" label="Buy a book" /><' +
        name +
        '/></>);',
      loader: 'jsx',
      resolveDir: process.cwd(),
    },
    jsx: 'automatic',
    write: false,
    bundle: true,
  });
  return bundle.outputFiles[0].text;
}

async function checkProps(page: Page, button: boolean) {
  const first = page.locator(button ? 'button.support' : 'iframe.support');
  await expect(first).toHaveCSS('margin-top', '7px');
  if (button) await expect(first).toHaveAccessibleName('Buy a book');
  await expect(page.locator('iframe').first()).toHaveAttribute('title', 'Support our work');
  await expect(page.locator('iframe').nth(1)).toHaveAttribute('title', config.title);
}

for (const framework of ['HTML', 'React'] as const) {
  for (const display of ['Card', 'Tip button'] as const) {
    test(framework + ' ' + display + ' embeds work on a third-party site', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await serve(page);
      await page.goto(site);
      await page.evaluate((draft) => localStorage.setItem('tipcard-v1', JSON.stringify(draft)), config);
      await page.reload();
      await page.getByRole('button', { name: 'Export', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Export wallet').selectOption({ index: 1 });
      await dialog.getByRole('button', { name: framework, exact: true }).click();
      const button = display === 'Tip button';
      const selector = dialog.getByLabel('Display');
      await selector.selectOption({ label: display });
      const code = await dialog.getByLabel('Export code').inputValue();
      expect(code).not.toContain('<script');
      await selector.selectOption({ label: 'Card' });
      await selector.selectOption({ label: display });
      const other = await dialog.getByLabel('Export code').inputValue();
      await page.route('https://publisher.test/', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body:
            '<!doctype html><body style="margin:0">' + (framework === 'HTML' ? code + other : '') + '</body>',
        }),
      );
      await page.goto('https://publisher.test/');
      if (framework === 'React') {
        await page.addScriptTag({ content: await compile(code, button ? 'TipButton' : 'TipCard') });
        await checkProps(page, button);
      }
      await expect(page.locator('iframe')).toHaveCount(2);
      if (button) {
        const triggers = page.getByRole('button', { name: label });
        await triggers.last().click();
        await expect(page.locator('iframe').first()).toBeHidden();
      }
      const frame = page.frameLocator('iframe').nth(1);
      const face = frame.locator('.face');
      await expect(face).toBeVisible();
      await expect(face.locator('svg').first()).toHaveAttribute('aria-label', /XMR/);
      await expect(frame.locator('header')).toHaveCount(0);
      await frame.locator('[data-act=copy]').click();
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe(config.wallets[1].address);
      await frame.locator('[data-act=choose]').click();
      await frame.getByRole('button', { name: /Bitcoin/ }).click();
      await expect(face.locator('svg').first()).toHaveAttribute('aria-label', /Bitcoin/);
      await page.setViewportSize({ width: 320, height: 670 });
      await expect.poll(async () => (await face.boundingBox())?.width).toBeLessThanOrEqual(320);
      const bounds = await face.boundingBox();
      const box = await page.locator('iframe').nth(1).boundingBox();
      expect(Math.abs((box?.height ?? 0) - (bounds?.height ?? 0))).toBeLessThan(2);
      await frame.locator('[data-act=qr]').click();
      const qr = frame.locator('dialog .code > svg');
      await expect(qr).toBeVisible();
      const fits = await qr.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
      });
      expect(fits).toBe(true);
      await expect(frame.getByRole('link', { name: /Open full card/ })).toHaveAttribute(
        'href',
        /^\.\/#give=/,
      );
      await frame.getByRole('button', { name: 'Close', exact: true }).click();
      if (button) {
        await page.getByRole('button', { name: 'Close', exact: true }).click();
        await expect(page.locator('iframe').nth(1)).toBeHidden();
      }
      expect(errors).toEqual([]);
    });
  }
}
for (const display of ['Card', 'Tip button']) {
  test(
    'standalone React ' + display + ' works offline with no published editor or external files',
    async ({ page }) => {
      await page.context().setOffline(true);
      await page.goto(pathToFileURL('dist/offline.html').href);
      await page.evaluate((draft) => localStorage.setItem('tipcard-v1', JSON.stringify(draft)), config);
      await page.reload();
      await page.getByRole('button', { name: 'Export', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Display').selectOption({ label: display });
      await dialog.getByRole('button', { name: 'React', exact: true }).click();
      await dialog.getByLabel('Export wallet').selectOption({ index: 1 });
      await dialog.getByLabel('Only export this wallet').check();
      const event = page.waitForEvent('download');
      await dialog.getByRole('button', { name: 'Save standalone JSX' }).click();
      const file = await event;
      const button = display === 'Tip button';
      const component = button ? 'TipButton' : 'TipCard';
      expect(file.suggestedFilename()).toBe(component + '.jsx');
      const source = await readFile(await file.path(), 'utf8');
      expect(source).not.toContain(config.wallets[0].address);
      expect(source).toContain('srcDoc=');
      const requests: string[] = [];
      await page.goto('about:blank');
      page.on('request', (r) => requests.push(r.url()));
      await page.addScriptTag({ content: await compile(source, component) });
      await checkProps(page, button);
      if (button) await page.getByRole('button', { name: label }).click();
      const frame = page.frameLocator('iframe').nth(1);
      await expect(frame.locator('.face > svg')).toHaveAttribute('aria-label', /XMR/);
      await frame.locator('[data-act=qr]').click();
      await expect(frame.locator('[data-value=copy]')).toHaveText(config.wallets[1].address);
      await expect(frame.locator('[data-value=memo]')).toHaveText('007');
      expect(requests.filter((url) => /^https?:/.test(url))).toEqual([]);
    },
  );
}

test('invalid or sample embed data never falls back to the editor', async ({ page }) => {
  await serve(page);
  await page.goto(site + 'embed.html#broken');
  await expect(page.getByRole('alert')).toContainText('Could not load');
  await expect(page.locator('header,tip-ts')).toHaveCount(0);
});

test('a blocked clipboard leaves the exact address or memo selected for manual copy', async ({ page }) => {
  await serve(page);
  const wallet = { ...config.wallets[1], memo: ' 00  123 ' };
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    document.execCommand = () => false;
  });
  await page.goto(site + 'embed.html#' + pack({ wallets: [wallet] }));
  await page.locator('.face [data-act="copy"]').click();
  const dialog = page.getByRole('dialog');
  const selected = () => page.evaluate(() => getSelection()?.toString());
  await expect(dialog.getByRole('alert')).toContainText('manually');
  await expect.poll(selected).toBe(wallet.address);
  await dialog.getByRole('button', { name: 'Copy memo or tag' }).click();
  await expect.poll(selected).toBe(wallet.memo);
  await expect(dialog.locator('[data-value="memo"]')).toHaveCSS('white-space', 'pre-wrap');
});

test('Markdown badge scopes the destination without requesting third-party images', async ({ page }) => {
  await serve(page);
  await page.goto(site);
  await page.evaluate((draft) => localStorage.setItem('tipcard-v1', JSON.stringify(draft)), config);
  await page.reload();
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'README', exact: true }).click();
  await dialog.getByRole('button', { name: 'Hosted badge' }).click();
  await dialog.getByLabel('Badge wallets').selectOption({ index: 2 });
  await dialog.getByLabel('Message', { exact: true }).fill('Tip (a) coffee');
  await dialog.getByLabel('Badge style').selectOption('flat-square');
  const markdown = await dialog.getByLabel('Export code').inputValue();
  expect(markdown).toContain('img.shields.io/badge/Tip%20%28a%29%20coffee-');
  expect(markdown).toContain('style=flat-square');
  expect(requests.filter((url) => url.includes('shields.io'))).toEqual([]);
  await dialog.getByRole('button', { name: 'Link', exact: true }).click();
  await expect(dialog.getByLabel('Only export this wallet')).toBeChecked();
  await dialog.getByRole('button', { name: 'README', exact: true }).click();
  await expect(dialog.getByLabel('Export code')).toHaveValue(markdown);
  const destination = markdown.split(')](')[1].slice(0, -1);
  await page.goto(destination);
  await expect(page.locator('.face > svg')).toHaveAttribute('aria-label', /Monero/);
  await expect(page.locator('[data-act=choose]')).toHaveCount(0);
});

test('badge text, logo and colors survive reopening a project and reset together', async ({ page }) => {
  await serve(page);
  await page.goto(site);
  await page.evaluate((draft) => localStorage.setItem('tipcard-v1', JSON.stringify(draft)), config);
  const dialog = page.getByRole('dialog', { name: 'Export' });
  const open = async () => {
    await page.reload();
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    await dialog.getByRole('button', { name: 'README', exact: true }).click();
    await dialog.getByRole('button', { name: 'Hosted badge' }).click();
  };
  await open();
  await dialog.getByLabel('Message', { exact: true }).fill('New strings');
  await dialog.getByLabel('Badge logo').selectOption('monero');
  await dialog.getByLabel('Label color').fill('#ccddff');
  const code = await dialog.getByLabel('Export code').inputValue();
  expect(code).toContain('labelColor=ccddff&logo=monero');
  await open();
  await expect(dialog.getByLabel('Export code')).toHaveValue(code);
  await dialog.getByRole('button', { name: 'Reset badge' }).click();
  await expect(dialog.getByLabel('Message', { exact: true })).toHaveValue(label);
  await expect(dialog.getByLabel('Badge logo')).toHaveValue('');
});
