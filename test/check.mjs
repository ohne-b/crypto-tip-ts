// Run from the repository root with Node 18+ after building. No packages or browser needed.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';

function load(code) {
  const registered = new Map();
  const window = {};
  const customElements = {
    get: (name) => registered.get(name),
    define: (name, implementation) => registered.set(name, implementation),
  };
  runInNewContext(code, { HTMLElement: class {}, customElements, window, btoa, atob, TextEncoder, TextDecoder });
  assert(registered.has('tip-ts'));
  assert(registered.has('tip-card'));
  assert(registered.get('tip-card').prototype instanceof registered.get('tip-ts'));
  assert.equal(window.Tipcard, window.TipTS);
  return window.TipTS;
}

const bundleSource = readFileSync('./dist/tip-ts.js', 'utf8');
assert.equal(readFileSync('./dist/tipcard.js', 'utf8') === bundleSource, true, 'legacy script path');
const T = load(bundleSource);
const wallets = [
  { name: 'Monero', symbol: 'XMR', network: 'Monero', address: 'demo-monero-check-123456789' },
  { name: 'USD Coin', symbol: 'USDC', network: 'Base', address: 'demo-usdc-check-123456789', memo: '000710' },
  { name: 'Custom & coin', symbol: '<X>', network: 'Local', address: 'demo-custom-check-123456789' },
];
const base = T.clean({ wallets, title: 'Support my project' });
const config = (overrides) => T.clean({ ...base, ...overrides });
const single = (overrides) => config({ wallets: [{ ...wallets[0], ...overrides }] });
const roundtrip = (input) => T.unpack(T.pack(input));
const positions = ['left', 'right', 'bottom'];
const modes = ['inline', 'button', 'off'];
const selectors = ['dropdown', 'icons', 'tabs'];
const sizes = [
  [480, 300],
  [400, 240],
  [620, 280],
  [420, 420],
  [380, 540],
];
const count = (text, part) => text.split(part).length - 1;

function checkSVG(svg) {
  assert.match(svg, /^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert(svg.endsWith('</svg>'));
  assert(
    !/<(?:a|script|iframe|image|foreignObject|object|embed|style|use|animate|set)\b|\s(?:xlink:)?href\s*=|\son\w+\s*=|url\((?!#)|#give=/i.test(
      svg,
    ),
    'Executable or external SVG content',
  );
  assert(!/\b(?:NaN|Infinity|undefined)\b/.test(svg), 'Non-numeric or missing attribute');
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const targets = new Set(ids);
  assert.equal(targets.size, ids.length, 'Duplicate SVG ID');
  for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert(targets.has(ref), 'Missing local SVG reference');
}

// Wallet data, link payloads and legacy settings.
assert.equal(JSON.stringify(base), JSON.stringify(roundtrip(base)));
assert.equal(roundtrip(base).wallets[1].memo, '000710');
assert.equal(single({ memo: '' }).wallets[0].memo, undefined);
assert.equal(single({ memo: '0' }).wallets[0].memo, '0');
assert.equal(single({ address: 'x'.repeat(512) }).wallets[0].address.length, 512);
assert.equal(single({ address: 'bitcoincash:qxxaddress' }).wallets[0].address, 'bitcoincash:qxxaddress');
assert.equal(T.isText('  '), false);
for (const invalid of ['bogus', '', 'bad!*', 'A'.repeat(350001)]) assert.throws(() => T.unpack(invalid));
for (const invalid of [null, {}, { wallets: [] }, { wallets: Array(65).fill(wallets[0]) }])
  assert.throws(() => roundtrip(invalid));
for (const invalid of [
  ' ',
  'word1 word2',
  ' leading',
  'trailing ',
  'x'.repeat(513),
  '漢'.repeat(512),
  'https://example.com',
  'bitcoin:address?amount=1',
  'monero:abc',
  'data:text/html,test',
  'javascript:void(0)',
  'xprv-test',
  'x\u202eBTC',
  'x\u2060y',
  '\ud800',
  '\uffff',
  'a\u00adb',
  '<x>',
]) {
  assert.equal(T.isAddress(invalid), false, 'Unexpected valid address: ' + JSON.stringify(invalid));
  assert.throws(() => single({ address: invalid }));
}
for (const invalid of [
  { symbol: '  ' },
  { name: '\n' },
  { network: ' ' },
  { memo: '  ' },
  { memo: 'a'.repeat(129) },
]) {
  assert.throws(() => single(invalid));
}
for (const w of wallets) {
  const short = config({ addressChars: 5 });
  assert.equal(T.shorten(w.address, short), w.address.slice(0, 5) + '…' + w.address.slice(-5));
  assert.equal(T.shorten(w.address, { ...short, addressMode: 'full' }), w.address);
}
assert.equal(T.shorten('12345', base), '12345');
assert.equal(config({ qrMode: 'exotic' }).qrMode, 'inline');
assert.equal(config({ qrMode: undefined, qr: false }).qrMode, 'off');
assert.equal(config({ qrMode: undefined, qr: true }).qrMode, 'button');
assert.equal(config({ style: 'unknown' }).style, T.defaults.style);
for (const [key, [lo, hi]] of Object.entries(T.ranges)) {
  assert.equal(config({ [key]: lo - 1 })[key], lo);
  assert.equal(config({ [key]: hi + 1 })[key], hi);
}
console.log('Wallet input, memo precision, bounds, sharing and compatibility checks passed.');

// All catalog data must survive export, and only selected icon assets go in the website script.
const symbols = new Set(),
  pairs = new Set(),
  artwork = new Set();
for (const { symbol, network, name, svg } of T.catalog) {
  const w = { symbol, network, name, address: 'example' };
  assert.deepEqual({ ...roundtrip({ wallets: [w] }).wallets[0] }, w);
  assert(!/\bhref=|\bonload=|<script|<foreignObject|javascript:|<image|url\(/i.test(T.coin(w) + T.coin(w, true)));
  symbols.add(symbol);
  pairs.add(JSON.stringify([symbol, network]));
  if (svg) artwork.add(symbol);
}
assert.equal(T.catalog.length, pairs.size);
for (const key of ['XMR', 'BTC', 'ETH', 'SOL', 'ZEC', 'ADA', 'USDC']) assert(artwork.has(key));
const script = T.websiteBundle(base);
const portable = load(script);
assert.equal(portable.catalog.length, 2);
for (const [i, w] of wallets.entries()) {
  assert(!script.includes(w.address));
  assert.equal(portable.coin(w), T.coin(w));
  assert.equal(portable.coin(w, true), T.coin(w, true));
  assert(
    portable.scene(base, i, true).svg === T.scene(base, i, true).svg,
    'Exported component changed the drawing',
  );
}
assert(script.length < readFileSync('./dist/tip-ts.js', 'utf8').length);
console.log('Presets', pairs.size, 'Unique symbols', symbols.size, 'Symbols with artwork', artwork.size);
console.log('Component sample bytes', Buffer.byteLength(script), 'gzipped', gzipSync(script).length);

const hostile = config({
  title: '<script> • "Help" & Support',
  subtitle: "You're welcome. 日本語 <script>",
  copy: '"><img src=x>',
  wallets: wallets.map((w, i) => (i === 2 ? { ...w, memo: '</text><script>alert()</script>' } : w)),
});
assert.equal(JSON.stringify(roundtrip(hostile)), JSON.stringify(hostile));
for (const style of ['plain', 'corner', 'watermark'])
  for (const icon of ['color', 'mono', 'white', 'badge']) {
    const card = { ...hostile, style, icon };
    const svg = T.readmeSVG(card);
    checkSVG(svg);
    checkSVG(T.scene(card, 2, true).svg);
    assert(svg.includes('&lt;script&gt;'));
    for (const w of wallets) assert(!svg.includes(w.address));
  }
assert.equal(config({ color: 'red;' }).color, T.defaults.color);
assert.equal(single({ color: 'red;</style>' }).wallets[0].color, undefined);
assert.equal(config({ qrInk: 'url(https://example.com)' }).qrInk, T.defaults.qrInk);
assert.equal(config({ qrInk: '#013b3c' }).qrInk, '#013B3C');
for (const overrides of [{ qrInk: '#BBBBBB' }, { qrEyeColor: '#999999' }, { qrPaper: '#080808' }]) {
  for (const qrAutoInk of [true, false, undefined]) {
    const saved = config({ ...overrides, qrAutoInk });
    const actual = T.qrSurface(saved, wallets[0]);
    assert.equal(actual.adjusted, false);
    assert.equal(actual.qrInk, saved.qrInk);
    assert.equal(actual.qrEyeColor, saved.qrEyeColor);
    assert.equal(actual.opacity, saved.qrOpacity);
    assert(actual.contrast < 5);
    assert(!Object.hasOwn(saved, 'qrAutoInk'));
  }
}
const colored = config({
  wallets: [
    { ...wallets[0], color: '#2255ff' },
    { ...wallets[1], color: '#ff9900' },
  ],
  title: 'Support',
  addressMode: 'full',
});
const stackSVG = T.readmeSVG(colored);
const title = (svg) => svg.match(/<title>(.*?)<\/title>/)[1];
assert.equal(count(title(stackSVG), 'Support'), 1);
assert.equal(count(title(T.readmeSVG({ ...colored, repeatHeading: true })), 'Support'), 2);
for (const w of colored.wallets) {
  assert(stackSVG.includes(T.theme(colored, w).start));
  assert(title(stackSVG).includes(w.address));
}
assert(title(stackSVG).includes('Memo / tag 000710'));
console.log('Standalone SVG, text escaping, wallet colors and manual QR color checks passed.');

// Verify style controls change the exported drawing, not just the saved setting.
const draw = (overrides) => T.scene(config(overrides), 0, true).svg;
const original = draw({});
for (const [key, value] of Object.entries({
  style: 'plain',
  color: '#DBA932',
  finish: 'solid',
  angle: 45,
  radius: 13,
  border: 0,
  markSide: 'left',
  markSize: 90,
  watermark: 30,
  icon: 'badge',
  showLogo: false,
  logoSize: 35,
  title: 'Vielen Dank',
  subtitle: 'Für das Projekt',
  showTitle: false,
  typeface: 'serif',
  titleSize: 22,
  align: 'center',
  addressChars: 5,
  addrSize: 14,
  assetSize: 18,
  selector: 'tabs',
  copy: 'Copy',
  buttonStyle: 'outline',
  buttonShape: 'pill',
  buttonWidth: 'stretch',
  density: 'airy',
  qrPosition: 'left',
  qrSize: 190,
  qrRadius: 0,
  qrPattern: 'dots',
  qrEyes: 'circle',
  qrInk: '#072546',
  qrEyeColor: '#013B3C',
  qrPaper: '#FFFFEC',
  qrMargin: 7,
  qrEcc: 'H',
}))
  assert(draw({ [key]: value }) !== original, key + ' did not change the scene');
for (const [key, values] of Object.entries({
  selector: selectors,
  typeface: ['sans', 'serif', 'mono'],
  align: ['left', 'right', 'center'],
  buttonStyle: ['filled', 'outline', 'soft', 'icon'],
  buttonShape: ['square', 'rounded', 'pill'],
  icon: ['color', 'mono', 'white', 'badge'],
  style: ['plain', 'corner', 'watermark'],
}))
  assert.equal(new Set(values.map((value) => draw({ [key]: value }))).size, values.length, key);
assert(!draw({ title: 'Schöne Grüße – Danke!' }).includes('<text '), 'Latin labels should be outlines');
assert(draw({ title: 'ありがとう' }).includes('<text '), 'Text fallback is missing');
console.log('Appearance settings, selectors, vector labels and fallback checks passed.');

// The same QR data paths must survive embedding, including QR-only downloads.
// The paper's outer radius and the viewport may differ between targets.
function markings(svg) {
  return svg.match(/<g transform="translate\(\d+ \d+\) scale\(\.5\)">[\s\S]*?<\/g>/)?.[0];
}
function checkQR(c, w, svg) {
  const qr = T.qrPreview(w, c);
  const marks = markings(qr.svg);
  assert(marks && svg.includes(marks), 'The embedded QR differs from the raw-address QR for ' + w.name);
  assert(qr.svg.includes(c.qrPaper) && qr.svg.includes(qr.qrInk) && qr.svg.includes(qr.qrEyeColor));
  assert(qr.modules >= 21 + 2 * c.qrMargin);
  return qr;
}
for (const qrPattern of ['square', 'rounded', 'dots'])
  for (const qrEyes of ['square', 'rounded', 'circle']) {
    for (const qrEcc of ['M', 'Q', 'H']) {
      const c = config({ qrPattern, qrEyes, qrEcc, qrInk: '#082743', qrEyeColor: '#2B1648', qrPaper: '#FFF5EF' });
      const web = T.scene(c, 1, true),
        art = T.scene(c, 1, false);
      const qr = checkQR(c, wallets[1], web.svg);
      checkQR(c, wallets[1], art.svg);
      assert.equal(markings(web.svg), markings(art.svg));
      assert.equal(qr.svg, portable.qrFor(wallets[1].address, c).svg);
      assert.notEqual(markings(qr.svg), markings(T.qrFor(wallets[0].address, c).svg));
    }
  }
console.log('QR rendering parity across all 27 pattern, finder and error-correction combinations passed.');

function bounds(z, w, h, where) {
  assert([z.x, z.y, z.width, z.height].every(Number.isFinite), where);
  assert(z.width > 0 && z.height > 0 && z.x >= -0.001 && z.y >= -0.001, where);
  assert(z.x + z.width <= w + 0.001 && z.y + z.height <= h + 0.001, where);
}
function checkTargets(web, where) {
  const { zones, width, height } = web;
  for (const [i, a] of zones.entries()) {
    bounds(a, width, height, where + ' ' + a.action + ' is outside the card');
    assert(a.label.trim());
    for (const b of zones.slice(i + 1)) {
      const dx = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const dy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      assert(dx <= 0.001 || dy <= 0.001, where + ' hit regions overlap: ' + a.action + ' / ' + b.action);
    }
  }
}
let layouts = 0;
function checkLayout(input) {
  const c = config(input);
  const { width, height, selector, qrMode, qrPosition, stackGap } = c;
  const where = [width + 'x' + height, selector, qrMode, qrPosition, 'QR' + c.qrSize].join(' ');
  const stack = T.scene(c, 0, false, true);
  assert.equal(stack.width, width, where);
  assert(stack.cardHeight >= height, where);
  assert.equal(stack.height, (stack.cardHeight + stackGap) * c.wallets.length - stackGap, where);
  assert.equal(stack.qrBoxes.length, c.wallets.length);
  assert.equal(count(stack.svg, 'aria-label="Address QR code"'), c.wallets.length);
  assert(stack.svg === T.readmeSVG(c), 'readmeSVG did not export the stacked scene');
  for (const [i, w] of c.wallets.entries()) {
    const web = T.scene(c, i, true),
      art = T.scene(c, i, false);
    assert.equal(web.width, width, where);
    assert.equal(art.width, width, where);
    assert.equal(web.height, art.height, where + ' height differs between web and SVG');
    assert.equal(web.height, stack.cardHeight, where + ' height changed across wallets or stack');
    assert.equal(art.zones.length, 0);
    if (qrMode === 'inline') assert.equal(web.qrSize, art.qrSize, where);
    const [minimum, maximum] = art.qrBounds;
    assert(art.qrSize >= minimum && art.qrSize <= maximum, where + ' auto-fit bounds');
    assert.equal(minimum, Math.min(maximum, Math.max(100, art.maxModules * 3)));
    assert(art.radiusLimit <= 36 && art.radiusLimit >= 0);
    assert.equal(web.maxModules, art.maxModules, where);
    assert(art.svg.includes('viewBox="0 0 ' + width + ' ' + web.height + '"'));
    assert(stack.svg.includes('transform="translate(0 ' + i * (stack.cardHeight + stackGap) + ')"'));
    const q = art.qrBoxes[0];
    assert.equal(q.size, art.qrSize);
    bounds({ ...q, width: q.size, height: q.size }, width, art.height, where + ' QR bounds');
    if (qrPosition === 'left') assert(q.x + q.size / 2 < width / 2, where);
    if (qrPosition === 'right') assert(q.x + q.size / 2 > width / 2, where);
    if (qrPosition === 'bottom') {
      assert.equal(q.x + q.size / 2, width / 2);
      assert(q.y + q.size / 2 > art.height / 2, where);
    }
    assert.equal(JSON.stringify(stack.qrBoxes[i]), JSON.stringify(q), where);
    const qr = checkQR(c, w, art.svg);
    assert.equal(q.modules, qr.modules);
    assert(stack.svg.includes(markings(qr.svg)));
    const act = web.zones.map((z) => z.action);
    assert(act.includes('copy') && !act.includes('view'));
    assert.equal(act.includes('memo'), !!w.memo);
    assert.equal(act.includes('qr'), qrMode !== 'off');
    assert.equal(act.includes('select'), selector !== 'dropdown' && c.wallets.length > 1);
    if (c.wallets.length === 1) assert(!act.includes('choose'));
    if (c.wallets.length > 1 && selector === 'dropdown') assert(act.includes('choose'));
    if (qrMode === 'inline') {
      assert.equal(JSON.stringify(web.qrBoxes[0]), JSON.stringify(q), where);
      assert.equal(markings(web.svg), markings(art.svg));
    } else {
      assert.equal(web.qrBoxes[0], null);
      assert(!web.svg.includes('aria-label="Address QR code"'));
    }
    checkTargets(web, where);
  }
  layouts++;
}
for (const [width, height] of sizes)
  for (const qrPosition of positions)
    for (const qrMode of modes) {
      for (const selector of selectors) checkLayout({ width, height, qrMode, qrPosition, selector });
    }
for (const qrPosition of positions)
  for (const qrSize of [120, 148, 180]) {
    checkLayout({ qrPosition, qrSize, qrMode: 'off', addressChars: 5 });
  }
for (const qrMode of modes) {
  checkLayout({
    width: 300,
    height: 180,
    qrMode,
    selector: 'tabs',
    buttonStyle: 'icon',
    style: 'corner',
    align: 'right',
  });
  checkLayout({ width: 960, height: 960, qrMode, qrSize: 420, qrPosition: 'bottom', stackGap: 60 });
  checkLayout({
    width: 620,
    height: 422,
    qrMode,
    qrSize: 229,
    qrPosition: 'bottom',
    title: 'Test title',
    subtitle: 'Test subtitle',
  });
}
checkLayout({ wallets: [wallets[0]], selector: 'tabs', showTitle: false, qrMode: 'button' });
checkLayout({
  wallets: [{ ...wallets[0], address: 'Z'.repeat(512), memo: 'A'.repeat(128) }],
  width: 300,
  height: 180,
  addressMode: 'full',
  qrEcc: 'H',
});
checkLayout({
  wallets: [...wallets, { ...wallets[0], symbol: 'LONGCUSTOMTICKER', name: 'W'.repeat(48) }],
  selector: 'icons',
  width: 300,
});
console.log(layouts + ' frame, stack, QR position, visibility and hit-region checks passed.');

// Each marker has an outer path, inner cutout and center. Version 1 has no
// alignment marker, version 3 has one and version 9 has six.
function markerPaths(n, qrEyes, qrCenter = 'auto') {
  const { svg } = T.qrFor('x'.repeat(n), config({ qrEcc: 'M', qrEyes, qrCenter, qrPattern: 'dots' }));
  return svg
    .match(/fill-rule="evenodd"[^>]* d="([^"]+)"/)[1]
    .split('M')
    .slice(1);
}
assert.equal(markerPaths(5, 'rounded').length, 9);
assert.equal(markerPaths(42, 'rounded').length, 12);
assert.equal(markerPaths(178, 'rounded').length, 27);
for (const n of [42, 178]) {
  for (const style of ['square', 'rounded', 'circle']) {
    const paths = markerPaths(n, style, 'circle');
    for (let i = 9; i < paths.length; i += 3) {
      assert.equal(paths[i].includes('a'), style !== 'square');
      assert.equal(paths[i + 1].includes('a'), style !== 'square');
      assert(paths[i + 2].includes('a'));
    }
    assert(!markerPaths(n, style, 'square').at(-1).includes('a'));
  }
}

// Card surfaces and QR-only downloads have different backdrops.
const clearTest = config({
  qrOpacity: 0,
  qrBorder: 3,
  qrBorderColor: '#D45F76',
  qrCenter: 'circle',
  wallets: [
    { ...wallets[0], color: '#FFF5DA' },
    { ...wallets[1], color: '#101622' },
  ],
});
const styled = roundtrip(clearTest);
for (const key of ['qrOpacity', 'qrBorder', 'qrBorderColor', 'qrCenter'])
  assert.equal(styled[key], clearTest[key]);
assert.equal(T.qrSurface(styled, styled.wallets[0]).opacity, 0);
assert.equal(T.qrSurface(styled, styled.wallets[1]).opacity, 0);
assert.equal(T.qrSurface(styled, styled.wallets[1]).inverted, false);
assert.equal(T.qrSurface(styled, styled.wallets[0]).inverted, false);
const stacked = T.readmeSVG(styled);
for (const [i, w] of styled.wallets.entries()) {
  const { opacity, qrInk, qrEyeColor } = T.qrSurface(styled, w);
  assert.equal(qrInk, styled.qrInk);
  assert.equal(qrEyeColor, styled.qrEyeColor);
  const preview = T.qrPreview(w, styled).svg;
  assert(preview.includes('fill-opacity="0"') && preview.includes('stroke="#D45F76"'));
  assert.equal(count(preview, '<rect '), 2);
  assert(preview.includes('fill="' + styled.qrPaper + '"'));
  const plain = T.qrPreview(w, { ...styled, qrBorder: 0 }).svg;
  assert.equal(count(plain, '<rect '), 1);
  assert.equal(markings(plain), markings(preview));
  const paper = `fill-opacity="${opacity / 100}"`;
  assert(stacked.includes(paper));
  for (const live of [true, false]) {
    const svg = T.scene(styled, i, live).svg;
    assert(svg.includes(paper) && svg.includes('stroke="#D45F76"'));
    checkQR(styled, w, svg);
  }
  assert(T.qrFor(w.address, styled).svg.includes('fill-opacity="0"'));
  assert.equal(
    markings(T.qrFor(w.address, styled).svg),
    markings(T.qrFor(w.address, { ...styled, qrOpacity: 100, qrBorder: 0 }).svg),
  );
  assert.notEqual(
    markings(T.qrFor(w.address, styled).svg),
    markings(T.qrFor(w.address, { ...styled, qrCenter: 'square' }).svg),
  );
}
const examples = JSON.parse(readFileSync('src/data/examples.json','utf8'));
assert.equal(new Set(examples.map((e) => e.id)).size, examples.length);
const featuredPatterns = new Set();
for (const { id, config: example } of examples) {
  const c = T.clean(example);
  if (c.showPattern && c.patternOpacity) featuredPatterns.add(c.pattern);
  checkSVG(T.readmeSVG(c));
  for (const [i, w] of c.wallets.entries()) {
    assert(w.address.includes('-not-a-wallet-'));
    const live = T.scene(c, i, true),
      still = T.scene(c, i, false);
    assert.equal(live.width, still.width, id);
    assert.equal(live.height, still.height, id);
    assert.equal(live.width, c.width, id);
    assert.equal(live.height, c.height, id);
    assert(T.qrSurface(c, w).contrast >= 5, id);
    for (const qrOpacity of [0, 1, 20, 55, 99, 100]) {
      const custom = { ...c, qrOpacity };
      assert.equal(T.qrSurface(custom, w).opacity, qrOpacity, id);
      assert.equal(markings(T.qrPreview(w, custom).svg), markings(T.qrFor(w.address, c).svg), id);
      assert(T.qrPreview(w, custom).svg.includes('fill-opacity="' + qrOpacity / 100 + '"'), id);
    }
    checkQR(c, w, still.svg);
    checkSVG(live.svg);
    checkSVG(still.svg);
  }
}
const originalPatterns = ['wave', 'flow', 'contours', 'rings', 'dots', 'grid', 'stripes', 'facets', 'weave'];
const extraPatterns = ['checks', 'crosses', 'fans', 'circuit', 'terrazzo', 'sunburst'];
assert.deepEqual(featuredPatterns, new Set(originalPatterns));
assert.deepEqual(new Set(Object.keys(T.patterns)), new Set([...originalPatterns, ...extraPatterns]));
for (const pattern of extraPatterns) {
  const c = config({ pattern, showPattern: true });
  checkSVG(T.readmeSVG(c));
  checkSVG(T.scene(c, 0, true).svg);
}
console.log(`Background opacity, custom edges, per-wallet contrast and ${examples.length} gallery designs passed.`);
