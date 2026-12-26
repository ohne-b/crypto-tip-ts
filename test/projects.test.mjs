import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { Studio } from '../src/editor/studio.svelte';
import {
  templates as examples,
  blank,
  loadDraft,
  listProjects,
  createProject,
  searchAssets,
  appearance,
  resize,
} from '../src/editor/project';
import { ranges } from '../src/renderer/config';
import { COINS as catalog } from '../src/data/catalog';
const T = { ranges, catalog };
const same = assert.deepEqual;
const read = structuredClone;
test('draft migration, grouped edits, tab conflicts and local storage', () => {
  vi.useFakeTimers();
  let now = 10000;
  vi.setSystemTime(now);
  function memory(seed = {}) {
    return {
      ...seed,
      get length() {
        return Object.keys(this).filter((key) => key !== 'length' && typeof this[key] === 'string').length;
      },
      getItem(key) {
        return this[key] ?? null;
      },
      setItem(key, value) {
        this[key] = value;
      },
    };
  }
  const store = memory();
  const open = (query = '', storage = store) => {
    vi.stubGlobal('localStorage', storage);
    return new Studio(new URLSearchParams(query));
  };
  const wallets = [
    {
      symbol: 'USDC',
      name: 'USD Coin',
      network: 'Base',
      address: 'test-receiving-address-base',
      memo: '000021',
      color: '#010234',
    },
    { symbol: 'USDC', name: 'USD Coin', network: 'Ethereum', address: 'test-receiving-address-eth' },
    {
      symbol: 'COIN',
      name: 'Custom < coin',
      network: 'Custom & network',
      address: 'test-custom-address',
      memo: '000-π-tag',
    },
  ];
  const base = open();
  assert.equal(base.id, 'main');
  assert.equal(base.key, 'tipcard-v1');
  assert.equal(base.problem, '');
  assert.equal(store.length, 0);
  same(base.doc.wallets, []);
  assert(base.wallets.length > 0 && base.wallets.every((w) => w.address.includes('-not-a-wallet-')));
  assert(!base.canUndo && !base.canRedo);
  assert(!base.change({ width: base.doc.width }));
  assert(!base.restore(true) && !base.restore(false));
  assert(!base.canUndo);
  base.select(900);
  assert.equal(base.index, base.wallets.length - 1);
  base.select(-10);
  assert.equal(base.index, 0);
  const start = read(base.doc);
  assert(base.change({ wallets, projectName: 'My test', locked: true, mdAddresses: true }, '', 2));
  assert.equal(base.index, 2);
  assert(!store.getItem(base.key).includes('-not-a-wallet-'));
  const first = read(base.doc);
  same(open().doc, first);
  assert.equal(open().index, 0);
  assert(base.restore(true));
  same(base.doc, start);
  assert.equal(base.index, 0);
  assert(base.restore(false));
  same(base.doc, first);
  assert.equal(base.index, 2);
  base.change({ wallets: [wallets[1]] });
  assert.equal(base.index, 0);
  base.restore(true);
  same(base.doc, first);
  assert.equal(base.index, 2);
  base.change({ title: 'a' }, 'title');
  now += 50;
  vi.setSystemTime(now);
  base.change({ title: 'ab' }, 'title');
  now += 50;
  vi.setSystemTime(now);
  base.change({ title: 'abc' }, 'title');
  assert(!base.canRedo);
  base.restore(true);
  assert.equal(base.doc.title, first.title);
  base.restore(false);
  assert.equal(base.doc.title, 'abc');
  base.change({ title: 'abcd' }, 'title');
  base.select(base.index);
  base.change({ title: 'abcde' }, 'title');
  now += 4000;
  vi.setSystemTime(now);
  base.change({ title: 'abcdef' }, 'title');
  base.restore(true);
  assert.equal(base.doc.title, 'abcde');
  base.restore(true);
  assert.equal(base.doc.title, 'abcd');
  base.restore(true);
  assert.equal(base.doc.title, 'abc');
  const gesture = Symbol('resize');
  const originalWidth = base.doc.width;
  base.change({ width: originalWidth + 8 }, gesture);
  now += 4000;
  vi.setSystemTime(now);
  base.change({ width: originalWidth + 12 }, gesture);
  base.change({ width: originalWidth + 20 }, Symbol('resize'));
  base.restore();
  assert.equal(base.doc.width, originalWidth + 12);
  base.restore();
  assert.equal(base.doc.width, originalWidth);
  base.change({ title: 'new edit' });
  assert(!base.canRedo);
  const previous = read(base.doc);
  base.change(appearance(examples[1].config));
  same(base.doc.wallets, previous.wallets);
  assert.equal(base.index, 2);
  base.restore(true);
  same(base.doc, previous);
  assert.equal(base.index, 2);
  console.log('Draft state, snapshots, selected wallets, grouping, redo invalidation and style undo passed.');

  const originalMain = store.getItem(base.key);
  for (const preset of examples) {
    const last = preset.config.wallets.at(-1).symbol;
    const session = open('style=' + preset.id + '&coin=' + last);
    assert.equal(session.id, preset.id);
    assert.equal(session.key, 'tipcard-style-' + preset.id);
    assert.equal(session.doc.projectName, preset.title);
    assert.equal(session.wallets[session.index].symbol, last);
    same(session.doc.wallets, []);
    session.change({ title: 'Draft ' + preset.title });
    assert(!store.getItem(session.key).includes('-not-a-wallet-'));
    same(open('project=' + preset.id).doc, session.doc);
  }
  assert.equal(store.getItem(base.key), originalMain);
  assert.equal(listProjects().length, examples.length + 1);
  const project = { ...base.doc, projectName: 'Separate copy' };
  const id = createProject(project);
  assert.match(id, /^p[a-z0-9]{6,32}$/);
  assert.equal(listProjects().length, examples.length + 2);
  same(listProjects().find((x) => x.id === id).doc, project);
  const copy = open('project=' + id + '&style=' + examples[0].id);
  assert.equal(copy.id, id);
  assert.equal(copy.key, 'tipcard-project-' + id);
  same(copy.doc, project);
  assert.equal(copy.wallets[0].memo, '000021');
  copy.change({ projectName: 'Renamed copy' });
  assert.equal(store.getItem(base.key), originalMain);
  assert.equal(open('project=' + id).doc.projectName, 'Renamed copy');
  copy.change(blank(), '', 0);
  assert(copy.canUndo && !copy.canRedo);
  same(copy.doc, blank());
  same(open('project=' + id).doc.wallets, []);
  assert.equal(store.getItem(base.key), originalMain);
  assert.equal(open('project=../x').id, 'main');
  assert.equal(open('project=xxx&style=' + examples[1].id).id, examples[1].id);
  assert.equal(open('project=main&style=' + examples[1].id).id, 'main');
  store.setItem('tipcard-project-p1234567', 'broken');
  store.setItem('tipcard-project-not-a-valid-id', originalMain);
  store.setItem('other-library', originalMain);
  assert.equal(listProjects().length, examples.length + 2);
  console.log('Project isolation, gallery and legacy keys, creation, reset and safe listing passed.');

  for (const invalid of [
    null,
    {},
    { wallets: {} },
    { wallets: examples[0].config.wallets },
    { wallets: [...wallets, { ...wallets[0], symbol: 'usdc', network: ' BASE ' }] },
    { wallets: [{ ...wallets[0], address: 'https://example.invalid/test' }] },
  ]) {
    assert.throws(() => loadDraft(invalid));
  }
  const legacy = loadDraft({
    wallets,
    buttonStyle: 'icon',
    qr: true,
    unsafeKey: 'untrusted',
    mdAddresses: 'true',
  });
  assert.equal(legacy.buttonStyle, 'filled');
  assert.equal(legacy.copyIconOnly, true);
  assert.equal(legacy.qrMode, 'button');
  assert.equal(legacy.mdAddresses, false);
  assert(!Object.hasOwn(legacy, 'unsafeKey'));
  assert.equal(legacy.projectName, 'Donation card');
  same(loadDraft(legacy), legacy);
  const broken = memory({ 'tipcard-v1': 'x-not-json' });
  const invalid = open('', broken);
  assert.match(invalid.problem, /unreadable/);
  invalid.change({ title: 'Retry' });
  assert.equal(broken.getItem(invalid.key), 'x-not-json');
  const unavailable = open('', {
    getItem() {
      throw Error('storage blocked');
    },
  });
  assert.match(unavailable.problem, /unavailable/);
  unavailable.change({ title: 'offline' });
  assert.equal(unavailable.doc.title, 'offline');
  const quota = open('', {
    getItem() {
      return null;
    },
    setItem() {
      throw Error('quota exceeded');
    },
  });
  quota.change({ title: 'over quota' });
  assert.match(quota.problem, /Could not save/);
  const shared = memory();
  const firstTab = open('', shared),
    secondTab = open('', shared);
  firstTab.change({ title: 'first' });
  secondTab.change({ title: 'second' });
  assert.match(secondTab.problem, /another tab/);
  assert.equal(open('', shared).doc.title, 'first');
  assert.equal(secondTab.doc.title, 'second');
  const fork = createProject(secondTab.doc);
  assert.equal(open('project=' + fork, shared).doc.title, 'second');
  firstTab.conflict(shared.getItem(firstTab.key));
  assert.equal(firstTab.problem, '');
  firstTab.conflict(null);
  assert.match(firstTab.problem, /another tab/);
  console.log(
    'Project validation, legacy migration, blocked storage, quota and conflicting-tab checks passed.',
  );

  vi.useRealTimers();
  vi.unstubAllGlobals();
});
test('catalog search and frame resizing', () => {
  const find = searchAssets;
  const all = find('  ');
  assert.equal(all.length, T.catalog.length);
  assert.equal(new Set(all).size, all.length);
  for (const [query, symbol, network] of [
    ['Monero', 'XMR', 'Monero'],
    ['bitcoin', 'BTC', 'Bitcoin'],
    ['ADA Cardano', 'ADA', 'Cardano'],
    ['USDC Base', 'USDC', 'Base'],
    ['base usdc', 'USDC', 'Base'],
    ['  USDC  eTHereum  ', 'USDC', 'Ethereum'],
    ['USD Coin Solana', 'USDC', 'Solana'],
  ]) {
    const first = find(query)[0];
    assert.equal(first?.symbol, symbol, query);
    assert.equal(first?.network, network, query);
  }
  const usdc = find('usdc').filter((x) => x.symbol === 'USDC');
  assert(usdc.length >= 3);
  assert(!find('this-asset-does-not-exist-137526').length);
  same(searchAssets('   usdc   '), searchAssets('USDC'));
  console.log('Catalog search, symbol and network ordering passed for ' + all.length + ' entries.');

  let dimensions = 0;
  for (const [width, height] of [
    [480, 300],
    [960, 180],
    [300, 960],
    [380, 540],
    [540, 360],
    [621, 281],
  ]) {
    for (const key of ['width', 'height']) {
      for (const value of [-8, 100, 224.7, 420, 777, 960, 2400]) {
        const doc = { width, height, locked: false };
        const free = resize(doc, key, value);
        const [lo, hi] = T.ranges[key];
        assert.equal(free[key], Math.max(lo, Math.min(hi, Math.round(value))));
        assert.equal(Object.keys(free).length, 1);
        doc.locked = true;
        const locked = resize(doc, key, value);
        for (const field of ['width', 'height']) {
          const [min, max] = T.ranges[field];
          assert(Number.isInteger(locked[field]) && locked[field] >= min && locked[field] <= max);
        }
        assert(
          Math.abs(locked.width * height - locked.height * width) <= Math.max(width, height),
          'aspect ratio roundoff',
        );
        dimensions++;
      }
    }
  }
  console.log(dimensions + ' locked and free dimension checks passed.');
});
