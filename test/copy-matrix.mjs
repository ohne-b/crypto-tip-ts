// Run from the project root with Node 18+ after building the component.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const window = {};
runInNewContext(readFileSync('./dist/tip-ts.js', 'utf8'), {
  window,
  HTMLElement: class {},
  customElements: { get() {}, define() {} },
  btoa,
  atob,
  TextEncoder,
  TextDecoder,
});
const T = window.TipTS;
const wallets = [
  { symbol: 'BTC', name: 'Bitcoin', network: 'Bitcoin', address: 'bc1q-demo-not-a-wallet-00004444' },
  { symbol: 'XMR', name: 'Monero', network: 'Monero', address: 'demo-' + 'ABCDEFG5x'.repeat(10), memo: '00125' },
];
// Hover must fade a fixed, independently painted layer in exported cards too.
const component = T.websiteBundle(T.clean({ wallets })).replace(/\s*([{}:;,])\s*/g,'$1');
const rules = [...component.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
  ([, selector]) => selector.includes('.zone') && /:(?:hover|active)/.test(selector),
);
assert(rules.length >= 2, 'expect hover and press feedback');
for (const [, selector, style] of rules) {
  assert.match(selector, /::before\s*$/);
  assert.match(style, /^\s*opacity:\s*[\d.]+;?\s*$/);
  const alpha = Number(style.split(':')[1].replace(';', ''));
  assert(alpha > 0 && alpha <= (selector.includes('.ring') ? 0.4 : 0.12));
}
assert.match(component, /\.zone::before\{[^}]*border-radius:inherit[^}]*opacity:0;transition:opacity /);
assert.match(component, /\.zone\.ring::before\{background:none;box-shadow:/);
assert.match(component, /prefers-reduced-motion:reduce\)\{button,\.zone::before\{transition:none/);
assert.match(component, /animation:copy-tick-front 900ms 2 alternate/);
assert.match(component, /translate\(1\.5px,-5px\) rotate\(-45deg\)/);
assert.doesNotMatch(component, /data-act="view"/);
const fixtures = [
  { width: 480, height: 300, selector: 'tabs', qrPosition: 'right', copyOpacity: 100 },
  {
    width: 300,
    height: 180,
    density: 'compact',
    qrPosition: 'left',
    align: 'right',
    addressMode: 'full',
    buttonWidth: 'stretch',
    buttonShape: 'pill',
    copyOpacity: 0,
    copy: 'Copy this payment address',
  },
  {
    width: 380,
    height: 540,
    selector: 'icons',
    qrPosition: 'bottom',
    align: 'center',
    addressChars: 16,
    buttonShape: 'square',
    copyOpacity: 35,
    showTitle: false,
  },
];
const end = (r) => r.x + r.width;
const bottom = (r) => r.y + r.height;
const epsilon = 0.001;
function checkTargets({ zones, width, height }, where) {
  for (const [i, a] of zones.entries()) {
    assert([a.x, a.y, a.width, a.height].every(Number.isFinite), where);
    assert(
      a.width > 0 &&
        a.height > 0 &&
        a.x >= -epsilon &&
        a.y >= -epsilon &&
        end(a) <= width + epsilon &&
        bottom(a) <= height + epsilon,
      where + ' outside frame: ' + a.action,
    );
    for (const b of zones.slice(i + 1)) {
      const dx = Math.min(end(a), end(b)) - Math.max(a.x, b.x);
      const dy = Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y);
      assert(dx <= epsilon || dy <= epsilon, where + ' overlap: ' + a.action + ' / ' + b.action);
    }
  }
}

let cases = 0;
function check(fixture, copyPosition, copySize, buttonStyle, qrMode) {
  const keys = { copyPosition, copySize, buttonStyle, qrMode, copyOpacity: fixture.copyOpacity };
  const c = T.unpack(T.pack(T.clean({ wallets, ...fixture, ...keys })));
  const name = [fixture.width, copyPosition, copySize, buttonStyle, qrMode, fixture.copyOpacity].join('/');
  for (const [k, v] of Object.entries(keys)) assert.equal(c[k], v, name + ' lost ' + k);
  let cardHeight;
  for (const [i, w] of wallets.entries()) {
    const where = name + ' ' + w.symbol;
    const web = T.scene(c, i, true),
      svg = T.scene(c, i, false);
    cardHeight ??= web.height;
    assert.equal(web.width, fixture.width, where);
    assert.equal(web.height, cardHeight, where);
    assert.equal(svg.width, web.width, where);
    assert.equal(svg.height, web.height, where);
    assert.equal(svg.zones.length, 0, where);
    assert.doesNotMatch(svg.svg, /copy-tick|data-copied|data-act="copy"|<button\b|<animate\b/i, where);
    assert(svg.qrBoxes[0], where);
    if (qrMode === 'inline') assert.deepEqual(svg.qrBoxes[0], web.qrBoxes[0], where);
    const get = (action) => web.zones.filter((z) => z.action === action);
    assert.equal(get('copy').length, 1, where);
    assert.equal(get('view').length, 0, where);
    assert.equal(get('memo').length, Number(!!w.memo), where);
    assert.equal(get('qr').length, Number(qrMode !== 'off'), where);
    checkTargets(web, where);
    for (const z of web.zones) {
      assert(Number.isFinite(z.radius) && z.radius >= 0, where);
      assert.match(z.tint, /^#[a-f0-9]{6}$/i);
      assert.equal(z.ring, z.action === 'qr' && qrMode === 'inline', where);
      if (z.ring) assert.equal(z.radius, Math.min(web.radiusLimit, c.qrRadius));
      // A mismatch here paints a protruding edge on hover at non-default zoom.
      if (
        (z.action === 'copy' && z.radius && c.buttonStyle !== 'clear' && c.copyOpacity > 0) ||
        (z.action === 'qr' && !z.ring) ||
        (z.action === 'select' && (c.selector === 'tabs' || z.i === i))
      ) {
        const r = [z.x, z.y, z.width, z.height, z.radius].map((n) => +n.toFixed(3));
        assert(
          web.svg.includes(`<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" rx="${r[4]}"`),
          where + ' highlight does not match ' + z.action,
        );
      }
    }
    const [copy] = get('copy'),
      address = web.addressBox;
    assert.ok(address, where);
    checkTargets({ ...web, zones: [...web.zones, { ...address, action: 'address artwork' }] }, where);
    assert.match(web.svg, /class="copy-tick"/);
    assert(copy.label.trim(), where);
    if (copyPosition === 'inline') {
      assert(copy.x >= end(address) - epsilon, where + ' copy must follow the address');
      assert(copy.y < bottom(address) && bottom(copy) > address.y, where + ' copy must share the address row');
    } else {
      assert(copy.y >= bottom(address) - epsilon, where + ' copy must be below the address');
    }
    cases++;
  }
}
for (const fixture of fixtures)
  for (const position of ['bottom', 'below', 'inline'])
    for (const size of ['small', 'medium', 'large'])
      for (const style of ['filled', 'soft', 'outline', 'icon', 'clear'])
        for (const qr of ['inline', 'button', 'off']) check(fixture, position, size, style, qr);
console.log(cases + ' copy layouts passed for live and standalone cards.');
