/* node test/scan.cjs | python test/scan.py */
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { strict: assert } = require('node:assert');
const { createHash } = require('node:crypto');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const sharp = require('sharp');
const source = readFileSync(process.argv[2] || './dist/tip-ts.js', 'utf8');
const ctx = {
  HTMLElement: class {},
  customElements: { get() {}, define() {} },
  document: {
    createElement() {
      return {
        getContext() {
          return null;
        },
      };
    },
  },
  window: {},
  TextEncoder,
  TextDecoder,
  btoa,
  atob,
};
runInNewContext(source, ctx);
const T = ctx.window.TipTS;
const revision = createHash('sha256').update(source).digest('hex');
console.error('Bundle SHA256', revision);
const out = __dirname + '/whole-output';
mkdirSync(out, { recursive: true });
function body(n, seed, alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz') {
  const bytes = createHash('sha512').update(seed).digest();
  return Array.from({ length: n }, (_, i) => alphabet[bytes[i % 64] % alphabet.length]).join('');
}
// Non-payable synthetic fixtures. Validate the exact encoded bytes, not address validity.
const xmr = { name: 'Monero', symbol: 'XMR', network: 'Monero', address: '4' + body(94, 'faux-monero') };
const btc = {
  name: 'Bitcoin',
  symbol: 'BTC',
  network: 'Bitcoin',
  address: 'bc1q' + body(38, 'faux-btc', 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'),
  color: '#24589A',
};
const evm = {
  name: 'USD Coin',
  symbol: 'USDC',
  network: 'Base',
  address: '0x' + body(40, 'faux-usdc', '0123456789ABCDEFabcdef'),
  color: '#A2E6BA',
};
const xrp = {
  name: 'XRP',
  symbol: 'XRP',
  network: 'XRP Ledger',
  address: 'r' + body(33, 'fake-xrp'),
  memo: '00013545',
  color: '#20252F',
};
const custom = {
  name: 'Test & Research',
  symbol: '<β>',
  network: 'Lab',
  address: 'äü示例' + body(30, 'synthetic') + '😄',
  memo: '000A&778',
};
const dyed = { qrInk: '#10283E', qrEyeColor: '#17467A', qrPaper: '#FFF6DF' };
const cases = [];
function add(
  name,
  wallets,
  options = {},
  index = 0,
  interactive = false,
  stack = wallets.length > 1 && !interactive,
) {
  const cfg = T.unpack(T.pack(T.clean({ ...T.defaults, wallets, ...options })));
  const expected = (stack ? wallets : [wallets[index]]).map((w) => w.address);
  const art = T.scene(cfg, index, interactive, stack);
  if (stack) assert.equal(T.readmeSVG(cfg), art.svg);
  assert.equal(art.qrBoxes.length, expected.length);
  assert.equal(art.qrBoxes.filter(Boolean).length, expected.length);
  assert(!/<(?:script|iframe|a|foreignObject|image)\b|(?:href|onload|onclick)\s*=|NaN|Infinity/i.test(art.svg));
  assert(!art.svg.includes('>Copy address<'));
  if (!interactive) assert.equal(art.zones.length, 0);
  if (cfg.addressMode === 'short') for (const addr of expected) assert(!art.svg.includes(addr));
  if (wallets.includes(xrp) && stack) assert(art.svg.includes('00013545'));
  assert.equal(art.height, art.cardHeight * expected.length + cfg.stackGap * (expected.length - 1));
  const codes = Array.from(
    art.svg.matchAll(/<svg [^>]*aria-label="Address QR code"[^>]*>[\s\S]*?<\/svg>/g),
    (m) => m[0],
  );
  assert.equal(codes.length, expected.length);
  const ids = Array.from(art.svg.matchAll(/\bid="([^"]+)"/g), (m) => m[1]);
  assert.equal(ids.length, new Set(ids).size);
  const boxes = art.qrBoxes.map((box, i) => ({ ...box, y: box.y + i * (art.cardHeight + cfg.stackGap) }));
  const label = [cfg.qrPattern, cfg.qrEyes, cfg.qrEcc, cfg.qrPosition, cfg.qrMargin, cfg.qrSize].join('/');
  cases.push({ name, expected, svg: art.svg, codes, width: art.width, height: art.height, boxes, label });
}
add('xmr-default', [xmr]);
add('btc-usdc', [btc, evm], {
  ...dyed,
  qrPattern: 'dots',
  qrEyes: 'circle',
  qrMode: 'off',
  style: 'corner',
  icon: 'badge',
});
add('xmr-btc-xrp', [xmr, btc, xrp], {
  ...dyed,
  style: 'watermark',
  repeatHeading: true,
  selector: 'icons',
  qrMode: 'button',
});
add('btc-usdc-xmr', [btc, evm, xmr], {
  qrPosition: 'left',
  qrPattern: 'square',
  qrEyes: 'square',
  icon: 'white',
  style: 'corner',
  finish: 'solid',
  qrSize: 190,
  subtitle: 'Keep the project going.',
});
add('bottom-full', [xmr, evm], {
  qrPosition: 'bottom',
  addressMode: 'full',
  qrSize: 250,
  align: 'center',
  qrEcc: 'H',
  qrPattern: 'dots',
  qrEyes: 'circle',
  showTitle: false,
});
add('multi-index', [xmr, evm, btc], { qrPattern: 'rounded', qrSize: 150 }, 1, false, false);
add('custom', [custom], { ...dyed, title: '<script> & "Text" 日本語', subtitle: 'دعم هذا المشروع' });
add('interactive-xmr', [xmr, evm, btc], { qrPosition: 'right', qrSize: 190 }, 0, true, false);
add(
  'interactive-eth',
  [btc, evm, xmr],
  { ...dyed, qrPosition: 'left', qrSize: 150, selector: 'tabs' },
  1,
  true,
  false,
);
add(
  'interactive-xrp',
  [btc, evm, xrp],
  { ...dyed, qrPosition: 'bottom', qrSize: 180, selector: 'icons' },
  2,
  true,
  false,
);
if (!process.env.SMOKE) {
  const patterns = ['square', 'rounded', 'dots'],
    eyes = ['square', 'rounded', 'circle'],
    ecl = ['M', 'Q', 'H'];
  let i = 0;
  for (const qrPattern of patterns)
    for (const qrEyes of eyes)
      for (const qrEcc of ecl)
        for (const qrSize of [150, 166, 190]) {
          const wallets = [[xmr], [btc, xmr], [xmr, evm, xrp]][i % 3];
          add('matrix-' + i, wallets, {
            ...(i % 2 === 0 ? dyed : {}),
            qrPattern,
            qrEyes,
            qrSize,
            qrEcc,
            qrRadius: [0, 16, 36][i % 3],
            qrPosition: i % 2 === 0 ? 'right' : 'left',
            qrMargin: 4 + (i % 5),
            style: ['plain', 'corner', 'watermark'][i % 3],
            repeatHeading: !!(i % 2),
            align: ['left', 'center', 'right'][i % 3],
          });
          i++;
        }
}
console.error(
  cases.length,
  'scenes',
  cases.reduce((n, c) => n + c.expected.length, 0),
  'symbols',
);
async function raster(svg, engine) {
  if (engine === 'rsvg') return sharp(Buffer.from(svg)).flatten({ background: '#fff' }).png().toBuffer();
  const image = await loadImage(Buffer.from(svg));
  const canvas = createCanvas(image.width, image.height),
    p = canvas.getContext('2d');
  p.fillStyle = 'white';
  p.fillRect(0, 0, image.width, image.height);
  p.drawImage(image, 0, 0);
  return canvas.toBuffer('image/png');
}
async function run() {
  for (const item of cases) {
    const { name, svg, codes, ...info } = item;
    const keep = !name.startsWith('matrix');
    if (keep) writeFileSync(out + '/' + name + '.svg', svg);
    for (const engine of ['rsvg', 'skia']) {
      const png = await raster(svg, engine);
      if (keep) writeFileSync(out + '/' + name + '-' + engine + '.png', png);
      const singles = await Promise.all(
        codes.map(async (qr, i) => {
          const alone = qr.replace(/ x="[^"]*" y="[^"]*"/, '');
          if (keep && engine === 'rsvg') writeFileSync(out + '/' + name + '-qr' + i + '.svg', alone);
          return (await raster(alone, engine)).toString('base64');
        }),
      );
      const rec = { name, engine, ...info, png: png.toString('base64'), singles };
      // Keep the pipe ASCII-safe even in Windows PowerShell. JSON restores the original UTF-16 code units.
      const line = JSON.stringify(rec).replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4,'0'));
      if (!process.stdout.write(line + '\n'))
        await new Promise((r) => process.stdout.once('drain', r));
    }
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
