import { test, vi } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

import { outputData, singlePage as buildPage } from '../src/export/files';
import runtimeSource from 'virtual:widget';
const singlePage = (out) => buildPage(out, runtimeSource);

import { Studio } from '../src/editor/studio.svelte';

const fs = require('node:fs'),
  vm = require('node:vm'),
  path = require('node:path');
let sharp;
try {
  sharp = require('sharp');
} catch {}
const root = process.cwd();
const asset = 'dist';
const source = (name) => fs.readFileSync(path.join(root, name), 'utf8');
let Card;
function run(code) {
  const env = {
    window: {},
    HTMLElement: class {},
    customElements: {
      get() {},
      define(name, klass) {
        if (name === 'tip-ts') Card = klass;
      },
    },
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
const env = run(source(asset + '/tip-ts.js'));
const T = env.window.TipTS;
const Widget = Card;
const wallets = [
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    network: 'Bitcoin',
    address: 'test-only-fake-address-do-not-send-btc',
    color: '#101622',
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    network: 'Ethereum',
    address: 'test-only-fake-address-do-not-send-ETH-012345678',
    color: '#FFF5DA',
  },
];
const styles = [
  ['#000000', '#000000', '#FFFFFF', 'rounded'],
  ['#140C07', '#521F2E', '#101010', 'dots'],
  ['#FFEFCA', '#BDC4D8', '#FFFFFF', 'square'],
  ['#39478B', '#EDAC10', '#2D366D', 'dots'],
];
const cases = [
  [true, 'legacy'],
  [undefined, 'new'],
  [false, 'manual'],
];
const counts = {},
  failures = [];
function expect(kind, ok, id, got) {
  const s = (counts[kind] ??= { pass: 0, fail: 0 });
  s[ok ? 'pass' : 'fail']++;
  if (!ok && failures.length < 6) failures.push([kind, id, got]);
}
function grab(html) {
  return html.match(/<svg [^>]*aria-label="Address QR code"[^>]*>[\s\S]*?<\/svg>/g) || [];
}
function popup(c, i, frame) {
  let body;
  const mock = Object.create(Widget.prototype);
  Object.assign(mock, {
    _config: c,
    index: i,
    frame,
    hasAttribute: () => false,
    open(_title, html) {
      body = html;
    },
  });
  mock.details(true);
  return body;
}
function check(kind, svg, c, id) {
  const marks = svg.match(/<g transform="translate\(\d+ \d+\) scale\(\.5\)">([\s\S]*?)<\/g>/)?.[1] || '';
  const inks = [...marks.matchAll(/(?:fill|stroke)="(#[0-9a-fA-F]{6})"/g)].map((m) => m[1].toUpperCase());
  const eye = inks.pop();
  const paper = svg.match(/fill="(#[0-9a-fA-F]{6})" fill-opacity="([\d.]+)"/) || [];
  const ok =
    inks.length >= 1 &&
    inks.every((hex) => hex === c.qrInk) &&
    eye === c.qrEyeColor &&
    paper[1]?.toUpperCase() === c.qrPaper &&
    Number(paper[2]) === c.qrOpacity / 100;
  expect(kind, ok, id, [...inks, eye, paper[1], paper[2]]);
}
async function pixels(kind, svg, c, id) {
  const n = Number(svg.match(/viewBox="0 0 (\d+) /)[1]);
  svg = svg.replace(/^<svg [^>]+>/, (tag) =>
    tag
      .replace(/ (x|y|width|height)="[^"]*"/g, '')
      .replace('<svg ', '<svg width="' + 8 * n + '" height="' + 8 * n + '" '),
  );
  const { data, info } = await sharp(Buffer.from(svg))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixel = (x, y) => {
    const i = (x * 8 + 4 + (8 * y + 4) * info.width) * 4;
    return data
      .subarray(i, i + 4)
      .toString('hex')
      .toUpperCase();
  };
  const eye = pixel(7, 7),
    ink = pixel(14, 10),
    alpha = pixel(2, 12).slice(-2);
  expect(
    kind + '-pixels',
    eye === c.qrEyeColor.slice(1) + 'FF' &&
      ink === c.qrInk.slice(1) + 'FF' &&
      Math.abs(parseInt(alpha, 16) - c.qrOpacity * 2.55) <= 1,
    id,
    [ink, eye, alpha],
  );
}
test('QR ink across surfaces', async () => {
  for (const [flag, label] of cases)
    for (const [qrInk, qrEyeColor, qrPaper, qrPattern] of styles)
      for (let qrOpacity = 0; qrOpacity <= 100; qrOpacity++) {
        const raw = {
          wallets,
          qrInk,
          qrEyeColor,
          qrPaper,
          qrPattern,
          qrOpacity,
          qrBorder: 0,
          qrMode: 'inline',
          qrMargin: 4,
          style: 'plain',
          finish: 'solid',
          ...(flag === undefined ? {} : { qrAutoInk: flag }),
        };
        let content = JSON.stringify({ ...raw, qrOpacity: (qrOpacity + 50) % 101 });
        const storage = {
          getItem() {
            return content;
          },
          setItem(key, v) {
            content = v;
          },
        };
        vi.stubGlobal('localStorage', storage);
        const start = () => new Studio(new URLSearchParams());
        const draft = start();
        draft.change({ qrOpacity });
        draft.restore(true);
        draft.restore(false);
        const c = start().doc;
        if (draft.problem) throw Error(draft.problem);

        const stack = grab(outputData(c, 'svg', 'all').svg);
        const id = [label, qrInk, qrEyeColor, qrPaper, qrOpacity].join(' ');
        expect(
          'state',
          c.qrInk === qrInk &&
            c.qrEyeColor === qrEyeColor &&
            c.qrOpacity === qrOpacity &&
            c.qrPaper === qrPaper,
          id,
          [],
        );
        for (let i = 0; i < 2; i++) {
          const w = wallets[i],
            name = id + ' ' + w.color;
          const live = T.scene(c, i, true),
            out = outputData(c, 'qr', i);
          const qr = {
            legacyInput: grab(T.scene(raw, i, true).svg)[0],
            live: grab(live.svg)[0],
            readme: grab(outputData(c, 'svg', i).svg)[0],
            stack: stack[i],
            popup: grab(popup(c, i, live))[0],
            qrOnly: out.svg,
            exportPreview: out.art,
            unbound: T.qrFor(w.address, c).svg,
            link: grab(
              T.scene(
                T.unpack(outputData(c, 'link', i, 'https://example.org/tip-ts/').link.split('#give=')[1]),
                0,
                true,
              ).svg,
            )[0],
          };
          for (const [kind, svg] of Object.entries(qr)) check(kind, svg, raw, name);
          if (flag === true && [0, 1, 37, 52, 99, 100].includes(qrOpacity)) {
            if (sharp)
              await Promise.all(['live', 'popup', 'qrOnly'].map((kind) => pixels(kind, qr[kind], raw, name)));
            const web = outputData(c, 'web', i);
            const snippet = singlePage(web),
              attr = snippet.match(/<tip-ts data-config='([^']+)'/)[1];
            const parsed = JSON.parse(
              attr
                .replaceAll('&#39;', "'")
                .replaceAll('&gt;', '>')
                .replaceAll('&lt;', '<')
                .replaceAll('&amp;', '&'),
            );
            const portable = run(snippet.match(/<script>([\s\S]+)<\/script>/)[1]).window.TipTS;
            check('singlePage', grab(portable.scene(parsed, 0, true).svg)[0], raw, name);
          }
        }
      }
  console.log(root, JSON.stringify(counts, null, 1));
  if (failures.length) {
    console.log('First mismatches', JSON.stringify(failures));
    throw Error('QR ink mismatches');
  }
}, 120000);
