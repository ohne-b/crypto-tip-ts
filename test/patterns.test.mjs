import { test } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { loadDraft, appearance } from '../src/editor/project';
import { outputData, singlePage as buildPage } from '../src/export/files';
import runtimeSource from 'virtual:widget';
const singlePage = (out) => buildPage(out, runtimeSource);
const applyStyle = (draft, style) => ({ ...draft, ...appearance(style) });
// Run from the project root. If sharp is installed, compare rendered pixels too.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const base = 'dist';
let sharp;
try {
  sharp = require('sharp');
} catch (e) {
  if (e.code !== 'MODULE_NOT_FOUND') throw e;
}
async function signature(svg) {
  if (!sharp) return svg;
  const pixels = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  return createHash('sha256').update(pixels).digest('hex');
}
function run(source) {
  const context = vm.createContext({
    window: {},
    HTMLElement: class {},
    customElements: { get() {}, define() {} },
    TextEncoder,
    TextDecoder,
    btoa,
    atob,
    URL,
    document: { getElementById: () => ({ addEventListener() {} }) },
  });
  vm.runInContext(source, context);
  return context;
}
const env = run(read(base + '/tip-ts.js'));
const T = env.window.TipTS;
const wallets = [
  { symbol: 'XMR', name: 'Monero', network: 'Monero', address: 'synthetic-example-only-XMR-01234567' },
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    network: 'Bitcoin',
    address: 'synthetic-example-only-BTC-23456789',
    color: '#131624',
  },
];
const palette = { color: '#FFA240', qrInk: '#000000', qrEyeColor: '#270A16', qrOpacity: 0 };
const patterns = ['wave', 'flow', 'contours', 'rings', 'dots', 'grid', 'stripes', 'facets', 'weave'];
const settings = {
  patternColor: '#912862',
  patternOpacity: 57,
  patternScale: 127,
  patternAngle: -19,
  patternX: 12,
  patternY: -14,
};
const site = 'https://example.org/cards/';
async function main() {
  for (const style of ['plain', 'corner', 'watermark']) {
    const base = { style, wallets, ...palette };
    const original = T.scene(base),
      off = await signature(original.svg);
    const unique = new Set([off]);
    assert.equal(T.clean(base).showPattern, false);
    for (const wave of [true, false]) {
      const old = { ...base, wave };
      const visible = wave && style === 'watermark';
      assert.equal(loadDraft(old).showPattern, visible, style + ' legacy draft');
      assert.equal((await signature(T.scene(old).svg)) !== off, visible, style + ' legacy rendering');
    }
    for (const pattern of patterns) {
      const id = style + '/' + pattern;
      const c = { ...base, showPattern: true, pattern, ...settings };
      const draft = loadDraft(JSON.parse(JSON.stringify(c)));
      const saved = appearance(draft);
      const live = T.scene(c, 0, true),
        still = T.scene(c);
      const linked = T.unpack(outputData(c, 'link', 0, site).link.split('#give=')[1]);
      const page = singlePage(outputData(c, 'web', 0));
      const html = JSON.parse(page.match(/<tip-ts data-config='([^']+)'/)[1]);
      const portable = run(page.match(/<script>([\s\S]+)<\/script>/)[1]).window.TipTS;
      for (const result of [draft, applyStyle(base, saved), linked, portable.clean(html)]) {
        for (const key of Object.keys(c).filter((k) => k !== 'wallets'))
          assert.equal(result[key], c[key], id + ' ' + key);
      }
      assert.equal(portable.scene(html, 0, true).svg, live.svg, id + ' standalone HTML');
      assert.equal(outputData(c, 'svg', 0).svg, still.svg, id + ' README');
      assert.equal(outputData(c, 'svg', 'all').svg, T.readmeSVG(c), id + ' stacked README');
      assert.equal(outputData(c, 'qr', 0).svg, outputData(base, 'qr', 0).svg, id + ' isolated QR');
      for (const f of [live, still]) {
        assert.deepEqual(f.qrBoxes, original.qrBoxes, id + ' unchanged QR placement');
        assert.equal(f.width, original.width);
        assert.equal(f.height, original.height);
        assert(f.svg.includes(c.qrInk) && f.svg.includes(c.qrEyeColor), id + ' exact ink');
        assert(f.svg.includes(c.patternColor), id + ' exact pattern color');
      }
      const hidden = { ...c, showPattern: false };
      assert.equal(await signature(T.scene(hidden).svg), off, id + ' off');
      if (sharp)
        assert.equal(await signature(T.scene({ ...c, patternOpacity: 0 }).svg), off, id + ' opacity zero');
      assert.equal(T.scene({ ...loadDraft(hidden), showPattern: true }).svg, still.svg, id + ' restored');
      const art = await signature(still.svg);
      unique.add(art);
      if (style === 'plain') {
        for (const key of Object.keys(settings)) {
          const changed = T.scene({ ...c, [key]: T.defaults[key] });
          assert.notEqual(await signature(changed.svg), art, id + ' changed ' + key);
        }
      }
    }
    assert.equal(unique.size, patterns.length + 1, style + ' distinct pattern artwork');
  }
  console.log(
    '27 card/pattern pairings, legacy waves, toggles, drafts, QR, HTML, links and SVG passed (' +
      (sharp ? 'rasterized' : 'SVG only') +
      ').',
  );
}
test('patterns', main, 30000);
