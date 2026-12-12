import { test } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { appearance, templates as examples } from '../src/editor/project';
const applyStyle = (draft, style) => ({ ...draft, ...appearance(style) });
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');
const root = process.cwd();
const dir = resolve(root, 'dist');

let Card;
let copied = [];
const runtime = {
  window: {},
  HTMLElement: class {},
  Element: Object,
  customElements: {
    get() {},
    define(n, impl) {
      if (n === 'tip-ts') Card = impl;
    },
  },
  navigator: {
    clipboard: {
      async writeText(t) {
        copied.push(t);
      },
    },
  },
  setTimeout() {},
  clearTimeout() {},
  btoa,
  atob,
  TextEncoder,
  TextDecoder,
};
function load(file) {
  runInNewContext(readFileSync(resolve(dir, file), 'utf8'), runtime, { filename: file });
}
load('tip-ts.js');
const { TipTS: T } = runtime.window;
assert.equal(new Set(examples.map((x) => x.id)).size, examples.length);
assert(examples.length >= 12);

const excluded = new Set(
  (
    'wallets title subtitle showTitle copy width height addressMode addressChars ' +
    'repeatHeading stackGap qrMode qrMargin qrEcc'
  ).split(' '),
);
function assertPreserved(prev, next, test) {
  for (const key of [...excluded, 'projectName', 'mdAddresses', 'locked', 'selection']) {
    assert.equal(JSON.stringify(next[key]), JSON.stringify(prev[key]), test + ' preserving ' + key);
  }
  assert(!JSON.stringify(next.wallets).includes('-not-a-wallet-'), test + ' demo address');
}
function markerPaths(svg) {
  const code = svg.match(/<svg [^>]*aria-label="Address QR code"[^>]*>[\s\S]*?<\/svg>/);
  assert(code, 'missing code');
  const pattern = code[0].match(/<g transform="translate\([\d.]+ [\d.]+\) scale\(\.5\)">[\s\S]*?<\/g>/);
  assert(pattern, 'missing QR pattern');
  return pattern[0];
}
let copyCases = 0;
async function checkCopy(c, i, action, value, label) {
  copied = [];
  const widget = Object.create(Card.prototype);
  widget._config = c;
  widget.index = i;
  widget.hasAttribute = () => false;
  const status = { textContent: '' };
  const button = {
    dataset: { act: action },
    setAttribute() {},
    removeAttribute() {},
    getAttribute: () => null,
    isConnected: true,
    classList: { add() {}, remove() {} },
    closest(sel) {
      return this;
    },
    querySelector(sel) {
      return sel.includes('tick') || sel.includes('feedback') ? null : status;
    },
  };
  widget.shadowRoot = {
    querySelector(sel) {
      return sel.includes('dialog') ? null : status;
    },
  };
  await widget.handle({ target: button, preventDefault() {} });
  assert.deepEqual(copied, [value], label + ' ' + action + ' exact clipboard payload');
  copyCases++;
}
const wallets = [
  {
    name: 'USD Coin',
    symbol: 'USDC',
    network: 'Ethereum',
    address: 'fixture-only-A-' + 'a5'.repeat(15),
    color: '#171B23',
  },
  {
    name: 'USD Coin',
    symbol: 'USDC',
    network: 'Base',
    address: 'fixture-only-B-' + 'a5'.repeat(15),
    memo: '000092',
  },
  {
    name: 'Custom & coin',
    symbol: 'Z&Q',
    network: 'Test network',
    address: 'fixture-custom-' + 'BCa84'.repeat(24),
    memo: '0000-a/b-α',
    color: '#E4FFFF',
  },
  { name: 'Monero', symbol: 'XMR', network: 'Monero', address: 'fixture-XMR-' + 'abc0424'.repeat(12) },
];
function draft(props) {
  return {
    ...T.defaults,
    title: 'Fund tools & docs',
    subtitle: 'Custom text with ä',
    copy: 'Copy receiving address',
    projectName: 'A saved project',
    mdAddresses: true,
    locked: true,
    selection: 1,
    width: 536,
    height: 332,
    stackGap: 26,
    repeatHeading: true,
    addressChars: 6,
    qrMargin: 5,
    qrEcc: 'Q',
    ...props,
  };
}
const scenarios = [
  draft({ wallets: [], selection: 0 }),
  draft({ wallets, qrMode: 'inline' }),
  draft({
    wallets: wallets.slice(0, 2),
    width: 350,
    height: 280,
    addressMode: 'full',
    qrMode: 'button',
    showTitle: false,
  }),
  draft({ wallets: wallets.slice(2, 3), width: 415, height: 460, qrMode: 'off', selection: 0 }),
];
async function main() {
  let pairs = 0,
    transfers = 0;
  for (const original of scenarios) {
    let state = structuredClone(original);
    for (const look of examples) {
      const test = look.id + ' ' + state.qrMode + ' x' + state.wallets.length;
      const before = JSON.stringify([state, look]);
      const next = applyStyle(state, look.config);
      assert.equal(JSON.stringify([state, look]), before, test + ' mutated input');
      const normalized = T.clean(look.config);
      for (const key of Object.keys(T.defaults)) {
        if (!excluded.has(key)) assert.equal(next[key], normalized[key], test + ' wrong ' + key);
      }
      assertPreserved(original, next, test);
      assert.equal(
        JSON.stringify(applyStyle(original, look.config)),
        JSON.stringify(next),
        test + ' previous look leaked',
      );
      state = next;
      transfers++;
      if (!state.wallets.length) continue;
      const c = T.clean(state);
      const unpacked = T.unpack(T.pack(c));
      assert.deepEqual(structuredClone(unpacked.wallets), original.wallets, test + ' roundtrip');
      const stack = T.scene(c, 0, false, true);
      assert.equal(stack.width, original.width, test);
      assert.equal(
        stack.height,
        stack.cardHeight * c.wallets.length + c.stackGap * (c.wallets.length - 1),
        test,
      );
      assert.equal((stack.svg.match(/aria-label="Address QR code"/g) || []).length, c.wallets.length, test);
      for (const [i, w] of c.wallets.entries()) {
        const label = test + ' #' + i;
        const live = T.scene(c, i, true),
          svg = T.scene(c, i, false);
        assert.equal(live.width, original.width, label);
        assert.equal(live.width, svg.width, label);
        assert.equal(live.height, svg.height, label);
        assert.equal(live.height, stack.cardHeight, label);
        assert(live.height >= original.height, label);
        assert.equal(svg.zones.length, 0, label + ' static');
        const copy = live.zones.filter((z) => z.action === 'copy');
        assert.equal(copy.length, 1, label + ' copy region');
        assert.equal(
          live.zones.some((z) => z.action === 'memo'),
          !!w.memo,
          label,
        );
        assert.equal(
          live.zones.some((z) => z.action === 'qr'),
          c.qrMode !== 'off',
          label,
        );
        assert.equal(
          live.zones.some((z) => z.action === 'view'),
          false,
          label + ' address is not clickable',
        );
        assert.equal(!!live.qrBoxes[0], c.qrMode === 'inline', label);
        const marks = markerPaths(T.qrPreview(w, c).svg);
        assert.equal(markerPaths(svg.svg) === marks, true, label + ' static QR');
        assert(stack.svg.includes(marks), label + ' stacked QR');
        if (c.qrMode === 'inline') {
          assert.equal(markerPaths(live.svg) === marks, true, label + ' interactive QR');
          assert.equal(JSON.stringify(live.qrBoxes[0]), JSON.stringify(svg.qrBoxes[0]), label);
        }
        if (c.qrMode !== 'off')
          assert.equal(markerPaths(T.qrPreview(w, c, live).svg) === marks, true, label + ' dialog');
        const surface = T.qrSurface(c, w);
        assert.equal(surface.opacity, c.qrOpacity, label + ' exact opacity');
        assert.equal(surface.qrInk, c.qrInk, label + ' exact pattern');
        assert.equal(surface.qrEyeColor, c.qrEyeColor, label + ' exact corners');
        assert.equal(markerPaths(T.qrFor(w.address, c).svg) === marks, true, label + ' raw colors');
        await checkCopy(c, i, 'copy', w.address, label);
        if (w.memo) await checkCopy(c, i, 'memo', w.memo, label);
        pairs++;
      }
    }
  }
  console.log(
    examples.length +
      ' looks, ' +
      transfers +
      ' style transfers, ' +
      pairs +
      ' web/SVG wallet pairs and ' +
      copyCases +
      ' exact mocked clipboard actions passed.',
  );
}
test('styles-v4', main, 30000);
