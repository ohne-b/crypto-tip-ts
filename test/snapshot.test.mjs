import { deflateSync, inflateSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { clean, pack, unpack } from '../src/renderer/config';
import { linkSnapshot } from '../src/renderer/snapshot';

const wallets = Array.from({ length: 64 }, (_, i) => ({
  name: 'Test coin ' + i,
  network: 'Test network ' + i,
  symbol: 'TEST',
  address: 'synthetic-' + i + '界'.repeat(330),
  memo: ' 00  123 ',
}));
const project = { title: 'Grüße ♥ 日本語', wallets, style: 'plain', finish: 'radial' };

test('compact links preserve every wallet and exact Unicode text in standard zlib data', () => {
  const text = JSON.stringify(project);
  const old = Buffer.from(text).toString('base64url');
  expect(pack(project)).toEqual(old);
  const link = linkSnapshot(project);
  expect(link.startsWith('z1.')).toBe(true);
  expect(link.length).toBeLessThan(old.length / 2);
  expect(inflateSync(Buffer.from(link.slice(3), 'base64url')).toString()).toBe(text);
  expect(unpack(link)).toEqual(clean(project));
  expect(unpack(old)).toEqual(unpack(link));
  expect(unpack('z1.' + deflateSync(text).toString('base64url'))).toEqual(clean(project));
});

test('reject truncated, oversized, malformed and checksum-damaged snapshots', () => {
  const link = linkSnapshot(project);
  const data = Buffer.from(link.slice(3), 'base64url');
  data[data.length - 1] ^= 1;
  for (const invalid of [
    'z1.',
    'z1.abc',
    'z2.' + link.slice(3),
    link.slice(0, -8),
    'z1.' + data.toString('base64url'),
    'z1.' + deflateSync(JSON.stringify(project) + ' '.repeat(300000)).toString('base64url'),
    'z1.' + deflateSync(Buffer.from([0xff])).toString('base64url'),
  ])
    expect(() => unpack(invalid)).toThrow();
});
