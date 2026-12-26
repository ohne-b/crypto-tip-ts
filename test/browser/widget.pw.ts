import { expect, test } from '@playwright/test';

const wallet = {
  symbol: 'ETH',
  name: 'Ethereum',
  network: 'Ethereum',
  address: 'synthetic-only-eth-001',
};
const config = {
  wallets: [wallet],
  triggerColor: '#196632',
  triggerShape: 'square',
  triggerSize: 'small',
  triggerIcon: 'none',
};

test.beforeEach(async ({ page }) => {
  await page.setContent('<tip-button label="Support"></tip-button>');
  await page.addScriptTag({ path: 'dist/tip-ts.js' });
});

test('the trigger respects custom styles and treats the label as plain text', async ({ page }) => {
  const button = page.locator('tip-button');
  const trigger = button.locator('[aria-haspopup="dialog"]').first();
  await expect(trigger).toBeDisabled();
  await button.evaluate((el, c) => el.setAttribute('data-config', JSON.stringify(c)), config);
  await expect(trigger).toHaveAccessibleName('Support');
  await expect(trigger).toHaveCSS('background-color', 'rgb(25, 102, 50)');
  await expect(trigger).toHaveCSS('font-size', '14px');
  await expect(trigger).toHaveCSS('border-radius', '2px');
  await expect(trigger.locator('svg')).toHaveCount(0);
  await button.evaluate((el, c) => {
    el.setAttribute('data-config', JSON.stringify({ ...c, triggerIcon: 'wallet', triggerSize: 'large' }));
    el.setAttribute('label', 'Keep <b>drawing</b>');
  }, config);
  await expect(trigger).toHaveAccessibleName('Keep <b>drawing</b>');
  await expect(trigger.locator('svg')).toHaveCSS('width', '24px');
  await expect(trigger.locator('b')).toHaveCount(0);
});

test('removing or breaking the configuration cannot revive an earlier recipient', async ({ page }) => {
  const button = page.locator('tip-button');
  const trigger = button.locator('[aria-haspopup="dialog"]').first();
  for (const invalid of [null, '{incomplete', '{"wallets":[]}', 'invalid-link']) {
    await button.evaluate((el, c) => el.setAttribute('data-config', JSON.stringify(c)), config);
    await trigger.click();
    await page.getByLabel(/Enlarge QR/).click();
    await expect(button.getByText(wallet.address, { exact: true })).toBeVisible();
    await button.evaluate((el, data) => {
      if (data === null) el.removeAttribute('data-config');
      else el.setAttribute('data-config', data);
      el.setAttribute('label', 'Support ' + String(data));
    }, invalid);
    await expect(trigger).toBeDisabled();
    await expect(button.locator('dialog[open]')).toHaveCount(0);
    await expect(button.locator('tip-ts .face')).toHaveCount(0);
    await expect(button.getByText(wallet.address, { exact: true })).toHaveCount(0);
  }
  await button.evaluate((el, c) => Object.assign(el, { config: c }), {
    wallets: [{ ...wallet, address: 'synthetic-only-eth-new-recipient' }],
  });
  await trigger.click();
  await page.getByLabel(/Enlarge QR/).click();
  await expect(button.getByText('synthetic-only-eth-new-recipient', { exact: true })).toBeVisible();
  await expect(button.getByText(wallet.address, { exact: true })).toHaveCount(0);
});

test('rejected property updates leave standalone cards and buttons inert', async ({ page }) => {
  await page.evaluate((c) => {
    const card = document.createElement('tip-card');
    document.body.append(card);
    for (const node of [document.querySelector('tip-button')!, card]) {
      Object.assign(node, { config: c });
      let rejected = false;
      try {
        Object.assign(node, { config: { wallets: [] } });
      } catch {
        rejected = true;
      }
      if (!rejected) throw Error('Expected invalid data to be rejected');
    }
  }, config);
  await expect(page.getByRole('button', { name: 'Unavailable' })).toBeDisabled();
  await expect(page.locator('tip-card .face')).toHaveCount(0);
});
