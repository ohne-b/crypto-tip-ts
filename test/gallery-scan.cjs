// Run node test/gallery-scan.cjs from the project root.
// No files are written. All QR decoding is local and compared against the raw fixture bytes.
'use strict';
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { strict: assert } = require('node:assert');
const sharp = require('sharp');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const dist = './dist/';
const ctx = {
  HTMLElement: class {},
  customElements: { define() {}, get() {} },
  window: {},
  TextEncoder,
  TextDecoder,
  btoa,
  atob,
};
const run = (f) => runInNewContext(readFileSync(join(dist, f), 'utf8'), ctx, { filename: f, timeout: 5000 });
run('tip-ts.js');
const T = (ctx.TipTS = ctx.window.TipTS);
const gallery=JSON.parse(readFileSync('src/data/examples.json','utf8'));
assert(Array.isArray(gallery) && gallery.length, 'Expected window.examples gallery in ' + dist + '/examples.js');

const decoder = String.raw`
import sys,json,base64,io,math
from collections import Counter
from PIL import Image
import zxingcpp
checked=Counter()
fail=Counter()
cards={}
def image(s): return Image.open(io.BytesIO(base64.b64decode(s))).convert('RGB')
def scan(im): return [b.bytes for b in zxingcpp.read_barcodes(im,formats=zxingcpp.BarcodeFormat.QRCode)]
for line in sys.stdin:
    r=json.loads(line)
    name=r['id']
    count=cards.setdefault(name, dict(pairs=set(), scanned=0, passed=0, failed=0, low=100,high=0))
    count['pairs'].add(r['index'])
    full=image(r['png'])
    tag=r['mode']+'/'+r['engine']
    assert full.size==(r['width'],r['height']), (name,tag,full.size)
    wants=[] if r['mode']=='hidden' else [r['expected'].encode('utf-8')]
    def verify(kind,im):
        got=scan(im); key=tag+'/'+kind
        checked[key]+=1
        if wants: count['scanned']+=1
        if got!=wants:
            fail[key]+=1
            count['failed']+=1
            print('FAIL',name,r['index'],r['asset'],key,'expected',len(wants),'detected',len(got),'matching',got==wants,'contrast',r.get('ratio'),'paperOpacity',r.get('opacity'),'QR',r['box'],flush=True)
        elif wants: count['passed']+=1
    verify('full',full)
    if r['box']:
        b=r['box']; x,y,s=b['x'],b['y'],b['size']
        count['low']=min(count['low'],r['ratio']);count['high']=max(count['high'],r['ratio'])
        if r['mode']!='popup':
            verify('crop',full.crop((math.floor(x),math.floor(y),math.ceil(x+s),math.ceil(y+s))))
public=0; passed=0
for name,c in cards.items():
    public+=c['scanned']
    passed+=c['passed']
    print('%s: %s wallets, %s/%s QR checks, failures %s, sampled background contrast %.2f–%.2f:1' % (name,len(c['pairs']),c['passed'],c['scanned'],c['failed'],c['low'],c['high']))
print('Gallery:', len(cards),'cards,',sum(len(c['pairs']) for c in cards.values()),'wallet selections,',passed,'/',public,'QR checks passed,',sum(checked.values())-public,'hidden-frame checks,',sum(fail.values()),'failures.')
print('By test:',dict(checked))
if fail or not public: sys.exit(1)
`;

// Estimate the minimum local contrast against actual composited paper, including gradients and watermark.
// Only the probe removes the dark QR marks. Decoder inputs below are the unmodified T.scene SVGs.
const lut = Array.from({ length: 256 }, (_, i) =>
  i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4,
);
const lum = (p, i = 0) => 0.2126 * lut[p[i]] + 0.7152 * lut[p[i + 1]] + 0.0722 * lut[p[i + 2]];
async function contrast(svg, box, c) {
  const patch = svg.replace(/<g transform="translate\(\d+ \d+\) scale\(\.5\)">[\s\S]*?<\/g>/, '');
  assert(patch !== svg, 'QR paper probe could not isolate dark modules');
  const { data, info } = await sharp(Buffer.from(patch))
    .flatten({ background: '#fff' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let min = 1,
    max = 0;
  const px = box.size / box.modules,
    margin = c.qrMargin;
  for (let i = margin; i < box.modules - margin; i++)
    for (let j = margin; j < box.modules - margin; j++) {
      const x = Math.floor(box.x + (i + 0.5) * px),
        y = Math.floor(box.y + (j + 0.5) * px);
      const l = lum(data, (x + info.width * y) * info.channels);
      min = Math.min(min, l);
      max = Math.max(max, l);
    }
  const inks = [c.qrInk, c.qrEyeColor].map((col) => lum(Buffer.from(col.slice(1), 'hex')));
  const ratio = c.inverted ? (Math.min(...inks) + 0.05) / (max + 0.05) : (min + 0.05) / (Math.max(...inks) + 0.05);
  return +ratio.toFixed(2);
}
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
async function main() {
  const proc = spawn(process.env.PYTHON || 'python3', ['-c', decoder], { stdio: ['pipe', 'inherit', 'inherit'] });
  const finished = once(proc, 'close');
  const errors = [];
  try {
    for (const [idx, ex] of gallery.entries()) {
      const id = ex.id || ex.title || 'card-' + idx;
      const c = T.clean(ex.config);
      if (process.argv.includes('--transparent')) {
        // These test fixtures explicitly choose ink for the alternative design.
        // Arbitrary color combinations are checked for fidelity in ink.test.mjs.
        const lightInk = ['ultraviolet', 'fieldwork', 'carbon', 'blueprint', 'merlot', 'nocturne'].includes(id);
        const ink = lightInk ? '#FFFFFF' : '#000000';
        Object.assign(c, { qrOpacity: 0, qrBorder: 0, qrInk: ink, qrEyeColor: ink });
      }
      const opacity = c.qrPaperOpacity ?? c.qrOpacity ?? c.qrBackgroundOpacity ?? 100;
      let dimensions;
      for (const [index, w] of ex.config.wallets.entries()) {
        const base = { id, index, asset: w.symbol + ' @ ' + w.network, expected: w.address, opacity };
        async function send(mode, svg, width, height, box) {
          const surface = T.qrSurface(c, w);
          if (mode === 'popup' && surface.inverted)
            svg = svg.replace(/(<svg [^>]*>)/, '$1<rect width="100%" height="100%" fill="#191d26"/>');
          const ratio = box ? await contrast(svg, box, { ...c, ...surface }) : null;
          for (const engine of ['rsvg', 'skia']) {
            const png = (await raster(svg, engine)).toString('base64');
            if (
              !proc.stdin.write(JSON.stringify({ ...base, mode, engine, width, height, box, ratio, png }) + '\n')
            )
              await once(proc.stdin, 'drain');
          }
        }
        for (const live of [true, false]) {
          try {
            const art = T.scene(c, index, live, false),
              box = art.qrBoxes[0];
            dimensions ??= [art.width, art.height];
            assert.deepEqual([art.width, art.height], dimensions, 'frame changed');
            assert.equal(!!box, !live || c.qrMode === 'inline', 'unexpected inline QR visibility');
            await send(!live ? 'svg' : box ? 'live' : 'hidden', art.svg, art.width, art.height, box);
            if (live && c.qrMode === 'button') {
              const qr = T.qrPreview(w, c);
              const svg = qr.svg.replace('<svg ', '<svg width="288" height="288" ');
              await send('popup', svg, 288, 288, { x: 0, y: 0, size: 288, modules: qr.modules });
            }
          } catch (e) {
            errors.push([id, index, base.asset, live ? 'live' : 'svg', e.message]);
          }
        }
      }
    }
  } finally {
    proc.stdin.end();
  }
  const [rc] = await finished;
  if (errors.length) console.error('Rendering failures:', errors);
  if (rc !== 0 || errors.length) process.exitCode = 1;
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
