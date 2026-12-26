import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { blank, listProjects } from '../src/editor/project';
import { checkVersions, pointLimit, readVersions, removeVersion, saveVersion } from '../src/editor/versions';

let storage;
beforeEach(() => {
  storage = {
    getItem(key) {
      return this[key] ?? null;
    },
    setItem(key, value) {
      this[key] = value;
    },
    removeItem(key) {
      delete this[key];
    },
  };
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => vi.unstubAllGlobals());

test('only explicit saves capture a project, isolated from the live draft and other projects', async () => {
  const start = readVersions('main');
  expect(storage.getItem(start.key)).toBeNull();
  const draft = blank();
  draft.wallets = [
    {
      name: 'Example',
      network: 'Synthetic',
      symbol: 'EX',
      address: 'synthetic-receiving-address',
      memo: '000123',
    },
  ];
  const saved = await saveVersion(start, '  First release  ', draft);
  expect(start.points).toHaveLength(0);
  expect(saved.points[0].name).toBe('First release');
  draft.wallets[0].memo = 'changed';
  expect(saved.points[0].doc.wallets[0].memo).toBe('000123');
  expect(readVersions('main')).toEqual(saved);
  expect(readVersions('amber').points).toEqual([]);
  const other = await saveVersion(readVersions('pabcdef'), 'First release', blank());
  expect(listProjects()).toEqual([]);
  await expect(removeVersion(other, saved.points[0])).rejects.toThrow(/this project/);
  const empty = await removeVersion(saved, saved.points[0]);
  expect(storage.getItem(saved.key)).toBeNull();
  expect(empty.points).toEqual([]);
  expect(readVersions('pabcdef')).toEqual(other);
});

test('rejects duplicate names and full lists without pruning older restore points', async () => {
  let state = readVersions('main');
  for (const name of ['', ' \t ', 'a'.repeat(51), 'bad\u200bname'])
    await expect(saveVersion(state, name, blank())).rejects.toThrow(/name/);
  state = await saveVersion(state, 'v1', blank());
  await expect(saveVersion(state, '  V1 ', blank())).rejects.toThrow(/different name/);
  for (let i = 2; i <= pointLimit; i++) state = await saveVersion(state, 'v' + i, blank());
  expect(state.points.at(-1).name).toBe('v1');
  await expect(saveVersion(state, 'more', blank())).rejects.toThrow(/make room/);
  expect(readVersions('main')).toEqual(state);
});

test('concurrent saves cannot silently replace one another and stale removals fail', async () => {
  const first = readVersions('main');
  const second = readVersions('main');
  const results = await Promise.allSettled([
    saveVersion(first, 'First', blank()),
    saveVersion(second, 'Second', blank()),
  ]);
  expect(results.filter((item) => item.status === 'fulfilled')).toHaveLength(1);
  expect(() => checkVersions(first)).toThrow(/another tab/);
  const old = readVersions('main');
  const latest = await saveVersion(old, 'Third', blank());
  await expect(removeVersion(old, old.points[0])).rejects.toThrow(/another tab/);
  expect(readVersions('main')).toEqual(latest);
});

test('failed writes, blocked storage and invalid records leave the originals untouched', async () => {
  vi.stubGlobal('navigator', {});
  const state = await saveVersion(readVersions('main'), 'Point', blank());
  storage.setItem = () => {
    throw Error('quota exceeded');
  };
  await expect(saveVersion(state, 'Two', blank())).rejects.toThrow(/browser storage/);
  expect(readVersions('main')).toEqual(state);
  for (const raw of [
    'not-json',
    '{"version":2,"points":[]}',
    '{"version":1,"points":[{}]}',
    '{"version":1,"points":[{"name":"Point","savedAt":55,"doc":{}}]}',
    JSON.stringify({ version: 1, points: [state.points[0], state.points[0]] }),
  ]) {
    storage[state.key] = raw;
    expect(() => readVersions('main')).toThrow(/originals/);
    expect(storage[state.key]).toBe(raw);
  }
  storage.getItem = () => {
    throw Error('denied');
  };
  expect(() => readVersions('main')).toThrow(/unavailable/);
});
