import { expect, test } from 'vitest';
import { appearance, loadDraft } from '../src/editor/project';
import { outputData } from '../src/export/files';
import { clean, textContrast, theme, unpack } from '../src/renderer/config';
import { scene } from '../src/renderer/scene';

const wallets = [
  { symbol: 'BTC', name: 'Bitcoin', network: 'Bitcoin', address: 'synthetic-btc-card-000001' },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    network: 'Ethereum',
    address: 'synthetic-eth-card-000002',
    color: '#FAC675',
  },
];
const colors = {
  textColor: '#223355',
  titleColor: '#0072AF',
  accentColor: '#A52376',
  borderColor: '#387456',
  markColor: '#BA7C25',
};
const gradient = { finish: 'radial', radialX: 70, radialY: 15, color: '#FFFFFF', endColor: '#111111' };

test('custom colors and radial origins survive drafts, saved looks, links and exports', () => {
  const style = { ...colors, ...gradient, selector: 'tabs' };
  const draft = loadDraft({ wallets, ...style });
  expect(appearance(draft)).toMatchObject(style);
  const link = outputData(draft, 'link', 0, 'https://example.org/');
  expect(unpack(link.link.split('#give=')[1])).toMatchObject(style);
  const live = scene(draft, 0, true);
  const card = scene(draft);
  for (const svg of [live.svg, card.svg]) {
    expect(svg).toContain('<radialGradient id="tc0g" cx="0.7" cy="0.15" r=".75">');
    expect(svg).toContain('stop-color="#111111"');
    expect(svg).toContain('color="#223355"');
    expect(svg).toContain('fill="#0072AF"');
    expect(svg).toContain('stroke="#387456"');
    expect(svg).toContain('color="#BA7C25"');
  }
  expect(live.svg).toContain('fill="#A52376"');
  expect(live.zones.find((z) => z.action === 'copy').tint).toBe('#ffffff');
  expect(outputData(draft, 'svg', 0).svg).toEqual(card.svg);
  expect(card.qrBoxes).toEqual(scene({ wallets }).qrBoxes);
  const stack = outputData(draft, 'svg', 'all').svg;
  expect(stack.match(/<radialGradient/g)).toHaveLength(2);
  expect(stack.match(/stop-color="#111111"/g)).toHaveLength(1);
});

test('manual text keeps exact stops and automatic text retains the gradient contrast guard', () => {
  const auto = clean({ wallets, ...gradient });
  const manual = { ...auto, ...colors };
  expect(theme(auto).end).not.toBe('#111111');
  expect(theme(manual).bg).toBe('radial-gradient(75% 75% at 70% 15%,#ffffff,#111111)');
  expect(textContrast(theme(manual))).toEqual({ ink: 1, title: 1 });
  const solid = { ...manual, finish: 'solid', textColor: '#000000', titleColor: '#FFFFFF' };
  expect(textContrast(theme(solid))).toEqual({ ink: 21, title: 1 });
  expect(theme(manual, wallets[1]).end).toEqual(theme(auto, wallets[1]).end);
  expect(theme({ ...manual, accentColor: '#FFFF11' }).onAccent).toBe('#13151b');
  expect(theme({ ...manual, accentColor: '', titleColor: '' })).toMatchObject({
    title: manual.textColor,
    accent: manual.textColor,
  });
});

test('invalid paint values cannot inject markup or external references', () => {
  for (const key of Object.keys(colors)) {
    const input = { wallets, [key]: 'url(https://invalid.test/image.svg)' };
    expect(clean(input)[key]).toBe('');
    expect(scene(input, 0, true).svg).toEqual(scene({ wallets }, 0, true).svg);
    expect(clean({ wallets, [key]: '#aabbcc' })[key]).toBe('#AABBCC');
  }
  expect(clean({ wallets, radialX: -4, radialY: 200 })).toMatchObject({ radialX: 0, radialY: 100 });
});
