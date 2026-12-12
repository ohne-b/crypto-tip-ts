// node test/alignment-scan.cjs [path/to/tip-ts.js] [--both]  (rsvg by default, --both adds Skia)
// Tests public export and enlarged-dialog artwork. All payloads are invalid sample addresses.
'use strict';
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { createHash } = require('node:crypto');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const bundlePath = process.argv.slice(2).find((arg) => !arg.startsWith('--')) || './dist/tip-ts.js';
const source = readFileSync(bundlePath, 'utf8');
let TipCard;
const env = {
  window: {},
  HTMLElement: class {},
  customElements: {
    get() {},
    define(n, cls) {
      if (n === 'tip-ts') TipCard = cls;
    },
  },
  TextEncoder,
  TextDecoder,
  btoa,
  atob,
};
runInNewContext(source, env);
const T = env.window.TipTS;
const engines = process.argv.includes('--both') ? ['rsvg', 'skia'] : ['rsvg'];
const skia = engines.length > 1 ? require('@napi-rs/canvas') : null;
const fixtures = [42, 95, 178].map((n) =>
  (
    'test-only-' +
    n +
    '-' +
    createHash('sha512')
      .update('sample' + n)
      .digest('base64')
      .repeat(3)
  ).slice(0, n),
);
fixtures.push('bc1q6g0htk-demo-BTC-not-a-wallet-s4hm22vy');
function popup(config) {
  let body;
  const mock = Object.create(TipCard.prototype);
  mock._config = config;
  mock.index = 0;
  mock.hasAttribute = () => true;
  mock.open = (_title, html) => {
    body = html;
  };
  mock.details(true);
  const match = body.match(/<svg [^>]*aria-label="Address QR code"[^>]*>[\s\S]*?<\/svg>/);
  assert(match, 'Missing dialog code');
  return match[0];
}
async function png(svg, size, background, engine) {
  const data = Buffer.from(svg.replace('<svg ', '<svg width="' + size + '" height="' + size + '" '));
  if (engine === 'rsvg') return sharp(data).flatten({ background }).png().toBuffer();
  const canvas = skia.createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(await skia.loadImage(data), 0, 0);
  return canvas.toBuffer('image/png');
}
const decoder = String.raw`
import sys,json,base64,io,collections
from PIL import Image
import zxingcpp
counts=collections.Counter()
versions=collections.Counter()
fail=collections.Counter()
detail=[]
for line in sys.stdin:
    x=json.loads(line)
    img=Image.open(io.BytesIO(base64.b64decode(x['png']))).convert('RGB')
    assert img.size==(x['size'],x['size'])
    tag=x['kind']+'/'+x['engine']
    counts[tag]+=1
    versions[x['version']]+=1
    raw=[b.bytes for b in zxingcpp.read_barcodes(img,formats=zxingcpp.BarcodeFormat.QRCode)]
    if raw != [x['address'].encode('utf-8')]:
        failure='missing' if not raw else 'wrong' if len(raw)==1 else 'extra'
        fail[tag+'/'+failure]+=1
        detail.append((failure,tag,len(x['address']),x['version'],x['style']))
print('Decoded %i/%i. By target %s. Versions %s. Failures %s.' % (sum(counts.values())-sum(fail.values()), sum(counts.values()),dict(counts),dict(versions), dict(fail)))
for d in detail[:12]:print('FAIL',*d)
if fail or sum(counts.values())!=int(sys.argv[1]):sys.exit(1)
`;
async function main() {
  const templates = [];
  for (const address of fixtures) {
    for (const qrPattern of ['square', 'rounded', 'dots'])
      for (const qrEyes of ['square', 'rounded', 'circle'])
        for (const qrCenter of ['auto', 'square', 'rounded', 'circle']) {
          const cfg = T.clean({
            ...T.defaults,
            wallets: [{ symbol: 'BTC', name: 'Bitcoin', network: 'Bitcoin', address }],
            qrPattern,
            qrEyes,
            qrCenter,
            qrPaper: '#B27F80',
            qrInk: '#14171F',
            qrEyeColor: '#14171F',
            qrRadius: 22,
            qrSize: 166,
            qrMargin: 4,
            qrEcc: 'M',
          });
          const qr = T.qrFor(address, cfg);
          const version = (qr.modules - 2 * cfg.qrMargin - 17) / 4;
          assert(Number.isInteger(version) && version >= 2);
          const style = [qrPattern, qrEyes, qrCenter].join('/');
          templates.push({
            kind: 'popup',
            svg: popup(cfg),
            size: 300,
            background: '#191d26',
            style,
            version,
            address,
          });
          templates.push({
            kind: 'export',
            svg: qr.svg,
            size: qr.modules * Math.ceil(650 / qr.modules),
            background: '#ffffff',
            style,
            version,
            address,
          });
        }
  }
  assert(templates.some((t) => t.version < 7) && templates.some((t) => t.version >= 7));
  console.log(
    'SHA256',
    createHash('sha256').update(source).digest('hex').slice(0, 16),
    fixtures.map((x) => x.length).join('/'),
    'bytes,',
    templates.length / 2,
    'configurations',
  );
  const proc = spawn(process.env.PYTHON || 'python3', ['-c', decoder, String(templates.length * engines.length)], {
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  const closed = once(proc, 'close');
  try {
    for (const { svg, background, ...row } of templates) {
      for (const engine of engines) {
        const image = await png(svg, row.size, background, engine);
        if (!proc.stdin.write(JSON.stringify({ ...row, engine, png: image.toString('base64') }) + '\n'))
          await once(proc.stdin, 'drain');
      }
    }
  } finally {
    proc.stdin.end();
  }
  const [code] = await closed;
  if (code !== 0) process.exitCode = 1;
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
