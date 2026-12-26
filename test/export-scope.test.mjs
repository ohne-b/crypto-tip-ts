import { expect, test } from 'vitest';
import { normalizeBase, outputData, pngDownload, pngScales, prepareExports } from '../src/export/files';
import { unpack } from '../src/renderer/config';

const wallets = [
  { symbol: 'USDC', name: 'USD Coin', network: 'Base', address: 'demo-public-base-01', memo: '00073' },
  { symbol: 'USDC', name: 'USD Coin', network: 'Polygon', address: 'demo-public-polygon-02' },
];
const base = 'https://example.test/tips/';
const draft = { wallets, buttonLabel: 'Tip here', mdAddresses: true };

test('selected-wallet embeds and links disclose only that wallet', () => {
  for (const type of ['web', 'button', 'link']) {
    const out = outputData(draft, type, 1, base, 'selected');
    expect(out.html).toContain(wallets[1].address);
    expect(out.hosted).not.toContain(wallets[0].address);
    expect(out.markup).not.toContain(wallets[0].memo);
    expect(unpack(out.link.split('#give=')[1]).wallets).toEqual([wallets[1]]);
  }
  expect(outputData(draft, 'link', 1, base).config.wallets).toEqual([...wallets].reverse());
  expect(draft.wallets[0].network).toBe('Base');
});

test('batch outputs are consistent even if the input object changes later', () => {
  const snapshot = structuredClone(draft);
  const batch = prepareExports(snapshot);
  snapshot.wallets[0].address = 'changed-address';
  snapshot.buttonLabel = 'Changed';
  snapshot.mdAddresses = false;
  expect(batch.web(0, true)).toEqual(outputData(draft, 'button', 0));
  expect(batch.qr(0)).toEqual(outputData(draft, 'qr', 0));
  expect(batch.readme('all')).toEqual(outputData(draft, 'svg', 'all'));
});

test('published paths preserve directory names and reject even empty queries or fragments', () => {
  expect(normalizeBase(base + 'index.html')).toBe(base);
  expect(normalizeBase(base + 'myindex.html')).toBe(base + 'myindex.html/');
  expect(normalizeBase(base + '(tip)')).toBe(base + '%28tip%29/');
  for (const suffix of ['?', '#', '?x=1', '#fragment']) expect(normalizeBase(base + suffix)).toBe('');
});

test('PNG scales respect canvas area and edge limits even for stacked wallets', async () => {
  expect(pngScales({ width: 480, height: 300 })).toEqual([1, 2, 3, 4, 6, 8]);
  expect(pngScales({ width: 960, height: 1600 })).toEqual([1, 2, 3]);
  expect(pngScales({ width: 960, height: 4096 })).toEqual([1, 2]);
  expect(pngScales({ width: 480, height: 8193 })).toEqual([]);
  await expect(pngDownload({ width: 960, height: 960 }, 8)).rejects.toThrow(/smaller PNG/);
});
