import { expect, test } from 'vitest';
import { templates } from '../src/editor/project';
import { scanArtwork, scanRegion } from '../src/editor/scan';
import { outputData } from '../src/export/files';
import { scene } from '../src/renderer/scene';

const card = {
  ...templates[0].config,
  wallets: [
    { symbol: 'BTC', name: 'Bitcoin', network: 'Bitcoin', address: 'synthetic-btc-card-00000001' },
    {
      symbol: 'ETH',
      name: 'Ethereum',
      network: 'Ethereum',
      address: 'synthetic-eth-card-00000002',
      memo: '0001',
      color: '#FBEEAA',
    },
  ],
};

test('inline scans use real artwork, including transparent QR backgrounds', () => {
  for (const template of templates) {
    const config = { ...template.config, qrMode: 'inline' };
    for (const i of config.wallets.keys()) {
      const expected = scene(config, i, true);
      const art = scanArtwork(config, i, 'Card');
      expect(art.svg).toBe(expected.svg);
      expect(art.box).toEqual(expected.qrBoxes[0]);
      expect(scanRegion(art)).not.toBeNull();
      expect(art.backdrop).toBeUndefined();
    }
  }
});

test('static, standalone and dialog scans target the requested wallet and surface', () => {
  const hidden = { ...card, qrMode: 'off' };
  expect(scanArtwork(hidden, 1, 'Card')).toBeNull();
  expect(scanArtwork(hidden, 1, 'Button')).toBeNull();
  expect(scanArtwork(hidden, 1, 'README').svg).toEqual(outputData(hidden, 'svg', 1).svg);
  const qr = outputData(hidden, 'qr', 1);
  expect(scanArtwork(hidden, 1, 'QR code')).toMatchObject({
    width: qr.width,
    height: qr.height,
    svg: qr.svg,
    backdrop: '#ffffff',
  });
  const popup = { ...card, qrMode: 'button', qrOpacity: 0 };
  expect(scanArtwork(popup, 1, 'Button')).toMatchObject({ width: 300, height: 300, backdrop: '#fafbfc' });
  const inverted = { ...popup, qrInk: '#FFFFFF', qrEyeColor: '#FFFFFF' };
  expect(scanArtwork(inverted, 0, 'Card').backdrop).toBe('#191d26');
  expect(scanArtwork(inverted, 0, 'QR code').backdrop).toBe('#151619');
});

test('scan bounds preserve the native pixel grid and reject oversized or invalid input', () => {
  const art = { width: 480, height: 300, box: { x: 270, y: 65.5, size: 169, modules: 41 } };
  expect(scanRegion(art)).toEqual({ left: 270, top: 65, width: 169, height: 170 });
  for (const patch of [
    { width: 4097 },
    { height: 4097 },
    { width: 3000, height: 3000 },
    { width: 0 },
    { width: NaN },
  ]) {
    expect(scanRegion({ ...art, ...patch })).toBeNull();
  }
  for (const patch of [
    { size: 0 },
    { size: 1025 },
    { x: -1 },
    { x: NaN },
    { y: Infinity },
    { x: 1900 },
    { y: 1900 },
  ]) {
    expect(scanRegion({ width: 2000, height: 2000, box: { ...art.box, ...patch } })).toBeNull();
  }
});
