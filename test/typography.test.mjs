import { expect, test } from 'vitest';
import { clean, pack, unpack } from '../src/renderer/config';
import { measure, scene } from '../src/renderer/scene';

const card = {
  title: 'Für die Straße',
  subtitle: 'A new issue every month',
  wallets: [
    { name: 'Bitcoin', symbol: 'BTC', address: 'synthetic-only-btc-0000', network: 'Bitcoin' },
    { name: 'Litecoin', symbol: 'LTC', address: 'synthetic-only-ltc-1111', network: 'Litecoin', memo: '007' },
  ],
};

test('letter spacing applies between glyphs, including fallback text', () => {
  for (const face of ['sans', 'serif', 'mono']) {
    expect(measure('ABC', 20, face, 0.1) - measure('ABC', 20, face)).toBeCloseTo(4);
    expect(measure('Ω', 20, face, 0.2)).toBe(measure('Ω', 20, face));
    expect(measure('', 20, face, 0.1)).toBe(0);
  }
  const fallback = scene({ ...card, title: '日本 <A>', titleSpacing: 10, titleCase: 'lower' });
  expect(fallback.svg).toContain('letter-spacing="2.6"');
  expect(fallback.svg).toContain('日本 &lt;a&gt;');
  expect(fallback.svg).toContain('<title>日本 &lt;A&gt;');
});

test('case and typeface controls change lettering without editing source text', () => {
  const art = (config) => scene({ ...card, ...config }).svg.split('</title>')[1];
  expect(art({ titleCase: 'upper' })).toBe(art({ title: card.title.toUpperCase() }));
  expect(art({ titleCase: 'lower' })).toBe(art({ title: card.title.toLowerCase() }));
  expect(art({ titleSpacing: 16 })).not.toBe(art({}));
  expect(art({ typeface: 'mono', bodyTypeface: 'inherit' })).toBe(
    art({ typeface: 'mono', bodyTypeface: 'mono' }),
  );
  expect(art({ typeface: 'mono', bodyTypeface: 'inherit' })).not.toBe(art({ typeface: 'mono' }));
  const c = { ...card, bodyTypeface: 'serif', titleCase: 'upper', titleSpacing: -4 };
  expect(unpack(pack(c))).toMatchObject(c);
  expect(clean({ ...card, bodyTypeface: 'inherit()', titleCase: 'all', titleSpacing: 99 })).toMatchObject({
    bodyTypeface: 'sans',
    titleCase: 'normal',
    titleSpacing: 20,
  });
});

test('narrow layouts reflow the widest heading consistently across wallets and static cards', () => {
  for (const bodyTypeface of ['sans', 'serif', 'mono', 'inherit']) {
    const settings = {
      ...card,
      bodyTypeface,
      typeface: 'serif',
      width: 300,
      height: 180,
      titleSpacing: 20,
      titleSize: 42,
      title: 'An incrediblylongword with generous spacing',
      titleCase: 'upper',
      selector: 'tabs',
    };
    const stack = scene(settings, 0, false, true);
    for (const i of [0, 1]) {
      const frame = scene(settings, i, true);
      expect(frame.height).toBe(stack.cardHeight);
      expect(frame.height).toBeGreaterThan(settings.height);
      expect(frame.svg).not.toMatch(/NaN|undefined|Infinity/);
      expect(frame.qrBoxes[0]).toEqual(stack.qrBoxes[i]);
      const copy = frame.zones.find((z) => z.action === 'copy');
      expect(copy.y).toBeGreaterThanOrEqual(frame.addressBox.y + frame.addressBox.height);
      expect(copy.y + copy.height).toBeLessThanOrEqual(frame.height);
    }
  }
});
