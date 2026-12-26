import { expect, test } from 'vitest';
import { prepareWallet } from '../src/editor/wallet';

const base = {
  name: 'USD Coin',
  symbol: 'USDC',
  network: 'Base',
  address: 'synthetic-address-01',
};

test('normalized wallet preserves destination case, memo and color', () => {
  const input = {
    ...base,
    symbol: ' usdc ',
    address: '  synthetic-CaseSensitive-01  ',
    memo: '000034',
    color: '#abC123',
  };
  expect(prepareWallet(input, [])).toEqual({
    ...base,
    address: 'synthetic-CaseSensitive-01',
    memo: '000034',
    color: '#ABC123',
  });
  expect(prepareWallet({ ...base, color: '', memo: '' }, [])).toEqual(base);
  expect(prepareWallet({ ...base, memo: ' Hello, world ' }, []).memo).toBe(' Hello, world ');
});

test('rejects invalid destinations, duplicate pairs and malformed optional data', () => {
  for (const address of [
    '',
    'x'.repeat(513),
    'fake\naddress',
    'synthetic-not-a-wallet-123',
    'https://example.test',
    'one two',
    'one\u200btwo',
  ]) {
    expect(() => prepareWallet({ ...base, address }, [])).toThrow(/public address/);
  }
  expect(() => prepareWallet({ ...base, network: 'base ' }, [base])).toThrow(/already in your project/);
  expect(prepareWallet({ ...base, network: 'Ethereum' }, [base]).network).toBe('Ethereum');
  expect(() => prepareWallet({ ...base, memo: 'a'.repeat(129) }, [])).toThrow(/memo/);
  expect(() => prepareWallet({ ...base, color: '#aabbccdd' }, [])).toThrow(/hex color/);
  expect(() => prepareWallet({ ...base, name: '' }, [])).toThrow(/currency name/);
});
