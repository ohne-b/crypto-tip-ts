import { expect, test } from 'vitest';
import { appearance, loadDraft } from '../src/editor/project';
import { clean, pack, theme, unpack } from '../src/renderer/config';
import { scene } from '../src/renderer/scene';
import { triggerStyle } from '../src/renderer/trigger';

const wallets = [
  { symbol: 'ETH', network: 'Ethereum', name: 'Ethereum', address: 'synthetic-only-eth-001' },
  {
    symbol: 'LTC',
    network: 'Litecoin',
    name: 'Litecoin',
    address: 'synthetic-only-ltc-002',
    color: '#181A21',
  },
];

test('the default website trigger inherits the selected wallet fill', () => {
  const c = clean({ wallets });
  const button = triggerStyle(c);
  expect(button).toEqual({
    color: theme(c).ink,
    background: theme(c).bg,
    fontSize: '16px',
    iconSize: '20px',
    padding: '14px 22px',
    gap: '10px',
    borderRadius: '99px',
    path: 'M12 20.5 3.8 12A5.4 5.4 0 0 1 12 5a5.4 5.4 0 0 1 8.2 7Z',
  });
  const alternate = triggerStyle(c, 1);
  expect(alternate.background).toBe(theme(c, wallets[1]).bg);
  expect(alternate.color).toBe('#ffffff');
  expect(triggerStyle(c, -1)).toEqual(button);
});

test('website trigger settings persist independently from the controls inside the card', () => {
  const controls = {
    triggerShape: 'square',
    triggerIcon: 'none',
    triggerColor: '#3B4ACF',
    triggerSize: 'small',
  };
  const draft = loadDraft({ wallets, ...controls });
  expect(appearance(draft)).toMatchObject(controls);
  const c = unpack(pack(draft));
  const style = triggerStyle(c);
  expect(style).toMatchObject({
    path: '',
    color: '#ffffff',
    background: controls.triggerColor,
    fontSize: '14px',
    borderRadius: '2px',
  });
  expect(triggerStyle(c, 1)).toEqual(style);
  expect(scene(c, 0, true).svg).toEqual(scene({ wallets }, 0, true).svg);
  const paths = ['heart', 'coin', 'wallet', 'none'].map(
    (triggerIcon) => triggerStyle({ ...c, triggerIcon }).path,
  );
  expect(new Set(paths).size).toBe(4);
  expect(triggerStyle({ ...c, triggerColor: '#FFFFFF' }).color).toBe('#13151b');
  const malformed = clean({
    wallets,
    triggerColor: 'url(https://example.test)',
    triggerSize: '7em',
    triggerIcon: '__proto__',
    triggerShape: 'toString',
  });
  expect(triggerStyle(malformed)).toEqual(triggerStyle(clean({ wallets })));
});
