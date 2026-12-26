import { expect, test } from 'vitest';
import { reviewWalletList } from '../src/editor/wallet-list';
import { loadDraft } from '../src/editor/project';
import { COINS } from '../src/data/catalog';

const row = 'USDC,Base,synthetic-test-address,000072,#abcd45';
const base = {
  symbol: 'USDC',
  network: 'Base',
  name: 'USD Coin',
  address: 'synthetic-test-address',
  memo: '000072',
  color: '#ABCD45',
};

test('accepts a pasted table with a header, blank lines, exact catalog pairs and optional columns', () => {
  const input = [
    '',
    'Symbol, Network, Address, Memo, Color',
    row,
    '',
    '  usdc , ETHEREUM , synthetic-secondary-address ',
    'BTC,Bitcoin,synthetic-test-btc,,#0afa2b',
  ].join('\r\n');
  const review = reviewWalletList(input, []);
  expect(review.errors).toEqual([]);
  expect(review.wallets).toEqual([
    base,
    { symbol: 'USDC', network: 'Ethereum', name: 'USD Coin', address: 'synthetic-secondary-address' },
    { symbol: 'BTC', network: 'Bitcoin', name: 'Bitcoin', address: 'synthetic-test-btc', color: '#0AFA2B' },
  ]);
  expect(loadDraft(review).wallets).toEqual(review.wallets);

  const table = 'symbol\tnetwork\taddress\tmemo\rUSDC\tBase\tsynthetic-test-address\tcomma, preserved';
  expect(reviewWalletList(table, []).wallets[0].memo).toBe('comma, preserved');
});

test('reports line numbers and blocks partial imports or replacement of an existing destination', () => {
  const lines = [
    'symbol,network,address',
    'BTC,Bitcoin,synthetic-test-address',
    '',
    'btc,BITCOIN,synthetic-duplicate',
    'ETH,Solana,synthetic-mismatch',
    'XMR,Monero,synthetic-not-a-wallet-01',
    row,
    'XRP,XRP Ledger,https://example.test',
    'USD,Base',
    'BTC,Bitcoin,"quoted"',
    'ETH,Ethereum,synthetic-more,broken,a,b',
    'SOL,Solana,synthetic-test-s,,invalid',
  ];
  const existing = Object.freeze([Object.freeze({ ...base })]);
  const review = reviewWalletList(lines.join('\n'), existing);
  expect(review.wallets).toEqual([]);
  expect(review.errors).toEqual([
    expect.stringMatching(/^Line 4 .*line 2/),
    expect.stringMatching(/^Line 5 .*symbol and network/),
    expect.stringMatching(/^Line 6 .*public address/),
    expect.stringMatching(/^Line 7 .*already in your project/),
    expect.stringMatching(/^Line 8 .*public address/),
    expect.stringMatching(/^Line 9 .*columns/),
    expect.stringMatching(/^Line 10 .*quotation marks/),
    expect.stringMatching(/^Line 11 .*columns/),
    expect.stringMatching(/^Line 12 .*hex color/),
  ]);
  expect(existing).toEqual([base]);
});

test('bounds pasted input and accounts for existing wallets before review', () => {
  for (const empty of ['', ' \t\n', 'symbol,network,address\n\n'])
    expect(reviewWalletList(empty, []).errors[0]).toMatch(/at least one/);
  const lines = COINS.slice(0, 65).map((a, i) => [a.symbol, a.network, 'synthetic-' + i].join(','));
  expect(reviewWalletList(lines.join('\n'), []).errors[0]).toMatch(/up to 64/);
  const allowed = lines.slice(0, 64).join('\n');
  expect(reviewWalletList(allowed, [base]).errors[0]).toMatch(/room for 63/);
  expect(reviewWalletList(allowed, []).wallets).toHaveLength(64);
  expect(reviewWalletList('x'.repeat(65537), []).errors[0]).toMatch(/smaller list/);
});
