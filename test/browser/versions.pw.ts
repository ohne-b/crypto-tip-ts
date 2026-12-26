import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { serve, site } from './site';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const stored = (page: Page, key = 'tipcard-v1') => page.evaluate((id) => localStorage.getItem(id), key);
const historyKey = 'tipcard-versions-main';
const draft = {
  projectName: 'First issue',
  title: 'Help print issue one',
  wallets: ['Base', 'Ethereum'].map((network, i) => ({
    name: 'USD Coin',
    network,
    symbol: 'USDC',
    address: 'synthetic-receiver-' + network,
    memo: '00000' + i,
  })),
};

async function points(page: Page, name = draft.projectName) {
  await button(page, name).click();
  await button(page, 'Restore points').click();
}
async function save(page: Page, name: string) {
  await page.getByLabel('Restore point name').fill(name);
  await button(page, 'Save point').click();
  await expect(page.getByRole('dialog')).toContainText('Restore point saved.');
}
async function download(page: Page, label: string) {
  const event = page.waitForEvent('download');
  await button(page, label).click();
  return JSON.parse(await readFile(await (await event).path(), 'utf8'));
}

test.beforeEach(async ({ page }) => {
  await serve(page);
  await page.goto(site);
  await page.evaluate((doc) => localStorage.setItem('tipcard-v1', JSON.stringify(doc)), draft);
  await page.reload();
});

test('preview, back up and restore a named point, undo once and explicitly remove it', async ({ page }) => {
  await points(page);
  expect(await stored(page, historyKey)).toBeNull();
  await save(page, 'Ready to print');
  await button(page, 'This project').click();
  await button(page, 'Reset project').click();
  await expect(button(page, 'Cancel')).toBeFocused();
  await button(page, 'Confirm reset').click();
  const reset = await stored(page);
  expect(reset).not.toContain('synthetic-receiver');
  await page.reload();
  await page.setViewportSize({ width: 320, height: 740 });
  await points(page, 'Donation card');
  const dialog = page.getByRole('dialog');
  const saved = dialog.getByRole('button', { name: /Ready to print/ });
  await saved.click();
  await expect(dialog.getByRole('img', { name: 'Saved card for First issue' })).toBeVisible();
  await expect(dialog).toContainText('synthetic-receiver-Base');
  await dialog.getByLabel('Preview wallet').selectOption({ label: 'USDC · Ethereum' });
  await expect(dialog).toContainText('synthetic-receiver-Ethereum');
  await expect(dialog).toContainText('000001');
  expect(await stored(page)).toBe(reset);
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThan(2);
  const backup = await download(page, 'Save point as JSON');
  expect(backup).toMatchObject(draft);
  expect(backup).not.toHaveProperty('points');
  await button(page, 'Restore project').click();
  await expect(button(page, draft.projectName)).toBeVisible();
  expect(await stored(page)).toBe(JSON.stringify(backup));
  await page.keyboard.press('Control+z');
  expect(await stored(page)).toBe(reset);
  await page.keyboard.press('Control+Shift+z');
  expect(await stored(page)).toBe(JSON.stringify(backup));

  await points(page);
  await saved.click();
  await button(page, 'Remove point').click();
  await expect(button(page, 'Cancel')).toBeFocused();
  await button(page, 'Cancel').click();
  await expect(button(page, 'Remove point')).toBeFocused();
  expect(await stored(page, historyKey)).toContain('Ready to print');
  await button(page, 'Remove point').click();
  await button(page, 'Confirm removal').click();
  await expect(dialog).toContainText('Restore point removed.');
  await expect(saved).toHaveCount(0);
  expect(await stored(page, historyKey)).toBeNull();
  expect(await stored(page)).toBe(JSON.stringify(backup));
});

test('stale tabs cannot discard newer restore points or replace a changed draft', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await serve(other);
  await other.goto(site);
  await points(page);
  await save(page, 'One');
  await page.getByRole('dialog').getByRole('button', { name: /^One/ }).click();
  await points(other);
  await save(other, 'Two');
  const latest = await stored(other, historyKey);
  await button(page, 'Remove point').click();
  await button(page, 'Confirm removal').click();
  await expect(page.getByRole('alert')).toContainText('another tab');
  expect(await stored(page, historyKey)).toBe(latest);
  await button(page, 'All points').click();
  await page.getByRole('dialog').getByRole('button', { name: /^Two/ }).click();

  await button(other, 'This project').click();
  await other.getByLabel('Project name').fill('Changes elsewhere');
  await other.getByLabel('Project name').press('Enter');
  await expect(button(page, 'Restore project')).toBeDisabled();
  await button(page, 'This project').click();
  await expect(button(page, 'Reset project')).toBeDisabled();
  expect(await download(page, 'Save JSON')).toMatchObject(draft);
  expect(await stored(page)).toContain('Changes elsewhere');
  await other.close();
});

test('a failed restore keeps the previous draft open and permits JSON backup', async ({ page }) => {
  await points(page);
  await save(page, 'Before');
  await button(page, 'This project').click();
  await page.getByLabel('Project name').fill('Current');
  await button(page, 'Restore points').click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Before/ })
    .click();
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error('simulated quota');
    };
  });
  await button(page, 'Restore project').click();
  await expect(page.getByRole('dialog')).toContainText('Your previous draft is still open.');
  await button(page, 'This project').click();
  await expect(page.getByLabel('Project name')).toHaveValue('Current');
  expect((await download(page, 'Save JSON')).projectName).toBe('Current');
  expect(await stored(page)).toContain('Current');
});

test('JSON import opens a separate draft without copying local history', async ({ page }) => {
  await points(page);
  await save(page, 'Original');
  await button(page, 'This project').click();
  const original = await stored(page);
  const local = await stored(page, historyKey);
  const doc = await download(page, 'Save JSON');
  const picker = page.getByRole('dialog').locator('input[type=file]');
  const file = (text: string) => ({
    name: 'project.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  });
  await picker.setInputFiles(file('invalid'));
  await expect(page.getByRole('alert')).toContainText('valid JSON');
  await picker.setInputFiles(file(JSON.stringify({ ...doc, projectName: 'Imported project' })));
  await expect(page).toHaveURL(/project=p/);
  await points(page, 'Imported project');
  await expect(page.getByRole('dialog')).toContainText('0 / 10');
  expect(await stored(page)).toBe(original);
  expect(await stored(page, historyKey)).toBe(local);
});
