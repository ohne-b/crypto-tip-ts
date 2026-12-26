import { test } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

import { outputData, singlePage as buildPage, normalizeBase } from '../src/export/files';
import runtimeSource from 'virtual:widget';
const singlePage = (out) => buildPage(out, runtimeSource);

// All addresses are deliberately synthetic.
const fs = require('node:fs'),
  assert = require('node:assert/strict'),
  vm = require('node:vm');
const base = 'dist';
function run(code) {
  const env = {
    window: {},
    HTMLElement: class {},
    customElements: { get() {}, define() {} },
    TextEncoder,
    TextDecoder,
    btoa,
    atob,
    URL,
    document: { getElementById: () => ({ addEventListener() {} }) },
  };
  vm.runInNewContext(code, env);
  return env;
}
const env = run(fs.readFileSync(base + '/tip-ts.js', 'utf8'));
const T = env.window.TipTS;
const wallets = [
  { symbol: 'ETH', network: 'Ethereum', name: 'Ethereum', address: 'test-not-real-0x&1234' },
  { symbol: 'USDC', network: 'Base', name: 'USD Coin', address: 'fake-wallet-test-base', memo: '00077' },
  {
    symbol: 'USDC',
    network: 'Polygon',
    name: 'USD Coin',
    address: 'another-qa-test-9999',
    memo: '01' + String.fromCharCode(96) + '1',
  },
];
const state = {
  ...T.defaults,
  endColor: '#FF922E',
  qrOpacity: 44,
  title: "Test's </script><p> & test",
  wallets,
  mdAddresses: true,
};
test('website, standalone, links and static exports', () => {
  const site = 'https://example.org/tip-ts/';
  for (const url of [
    'http://example.org/',
    'https://user:pwd@example.org',
    'https://a.chatgpt.site/',
    'data:xyz',
    'https://example.org/?q=test',
  ])
    assert.equal(normalizeBase(url), '');
  for (const i of [0, 1, 2]) {
    const w = wallets[i];
    const web = outputData(state, 'web', i);
    assert.equal(web.config.wallets[0].address, w.address);
    assert(web.html.startsWith('<script defer src="./tip-ts.js"></script>\n<tip-ts data-config='));
    assert(web.html.endsWith('</tip-ts>'));
    const standalone = singlePage(web);
    assert.equal(standalone.match(/<script>/g).length, 1);
    assert.equal(standalone.match(/<\/script>/g).length, 1);
    const attr = standalone.match(/<tip-ts data-config='([^']+)'/)[1];
    const parsed = JSON.parse(
      attr.replaceAll('&#39;', "'").replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&'),
    );
    const script = standalone.match(/<script>([\s\S]+)<\/script>/)[1];
    assert(!script.includes(w.address));
    const portable = run(script).window.TipTS;
    for (let k = 0; k < 3; k++)
      assert.equal(portable.scene(parsed, k, true).svg, T.scene(web.config, k, true).svg);
    const link = outputData(state, 'link', i, site);
    assert.equal(T.unpack(link.link.split('#give=')[1]).wallets[0].address, w.address);
    const readme = outputData(state, 'svg', i);
    assert.equal(readme.svg, T.scene(state, i, false).svg);
    assert(readme.markdown.startsWith('![') && readme.markdown.includes('](./' + readme.filename + ')'));
    assert(readme.markdown.includes(w.address));
    if (w.memo) assert(readme.markdown.includes(w.memo));
    const qr = outputData(state, 'qr', i);
    assert(qr.svg.includes('fill-opacity="0.44"') && qr.art.includes('fill-opacity="0.44"'));
    assert.equal(qr.svg.replace(/width="\d+" height="\d+" /, ''), T.qrPreview(w, state).svg);
  }
  for (const color of ['#101622', '#FFF5DA']) {
    const c = {
      ...state,
      color,
      endColor: '',
      qrOpacity: 0,
      mdAddresses: false,
      addressMode: 'short',
      addressChars: 6,
    };
    const raw = outputData(c, 'qr', 0);
    assert(raw.art.includes('fill-opacity="0"'));
    assert.equal(raw.svg.replace(/width="\d+" height="\d+" /, ''), raw.art);
    assert.equal(raw.inverted, false);
    assert.equal(raw.art, T.qrFor(wallets[0].address, c).svg);
    const white = outputData({ ...c, qrInk: '#FFFFFF', qrEyeColor: '#FFFFFF' }, 'qr', 0);
    assert.equal(white.inverted, true);
    const readme = outputData(c, 'svg', 0);
    assert(readme.svg.includes('test-n…x&amp;1234'));
    assert(!readme.markdown.includes(wallets[0].address));
    assert.equal(T.shorten(wallets[0].address, c), 'test-n…x&1234');
    assert.equal(outputData(c, 'web', 0).config.wallets[0].address, wallets[0].address);
  }
  const all = outputData(state, 'svg', 'all');
  assert.equal(all.svg, T.readmeSVG(state));
  for (const w of wallets) assert(all.markdown.includes(w.address));
  assert.equal(outputData(state, 'web', 0).config.wallets[0].symbol, 'ETH');
  assert.throws(() => outputData({ ...state, wallets: [] }, 'svg', 0));
  assert.throws(() =>
    outputData({ ...state, wallets: [{ ...wallets[0], address: 'fake-not-a-wallet-test' }] }, 'svg', 0),
  );
  console.log('Website, single-file HTML, README, stacked SVG, raw QR and share links passed.');
});

test('Markdown code spans retain significant spaces in a memo', () => {
  const memo = ' 000123 ';
  const output = outputData({ ...state, wallets: [{ ...wallets[0], memo }] }, 'svg', 0);
  assert(output.markdown.endsWith('Memo or tag `  000123  `'));
});
