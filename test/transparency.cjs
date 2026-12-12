'use strict';
const fs = require('node:fs'),
  vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const sharp = require('sharp');
const ctx = {
  HTMLElement: class {},
  customElements: { get() {}, define() {} },
  window: {},
  TextEncoder,
  TextDecoder,
  btoa,
  atob,
};
vm.createContext(ctx);
const bundle = process.argv[2] || 'dist/tip-ts.js';
vm.runInContext(fs.readFileSync(bundle, 'utf8'), ctx);
const T = ctx.window.TipTS;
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
const checks = [],
  images = [];
function check(label, actual, expected, tol = 1) {
  const ok = actual.length === expected.length && actual.every((a, i) => Math.abs(a - expected[i]) <= tol);
  checks.push({ label, ok, expected, actual });
}
const rgb = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
const raster = async (s, scale = 1) =>
  sharp(Buffer.from(s), { density: 72 * scale })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
const pixel = (r, x, y) => {
  const n = (Math.round(x) + Math.round(y) * r.info.width) * 4;
  return Array.from(r.data.subarray(n, n + 4));
};
async function testQR(svg, modules, w, c, label, inScene) {
  const n = modules * 8;
  const s = svg.replace(/^<svg [^>]+>/, (tag) =>
    tag.replace(/ (x|y|width|height)="[^"]*"/g, '').replace('<svg ', '<svg width="' + n + '" height="' + n + '" '),
  );
  const r = await raster(s);
  const a = Math.round(c.qrOpacity * 2.55);
  const coords = [
    [16, n / 2],
    [n - 16, n / 2],
    [n / 2, 16],
    [n / 2, n - 16],
  ];
  check(
    label + ' margin-alpha',
    coords.map(([x, y]) => pixel(r, x, y)[3]),
    [a, a, a, a],
  );
  check(label + ' dark-module-alpha', [pixel(r, 60, 60)[3]], [255]);
  if (!inScene) {
    const png = await sharp(Buffer.from(s)).flatten({ background: w.color }).png().toBuffer();
    images.push({ label, address: w.address, png: png.toString('base64') });
  }
}
async function testScene(frame, c, indices, label) {
  const nested = frame.svg.match(/<svg [^>]*aria-label="Address QR code"[^>]*>[\s\S]*?<\/svg>/g);
  const r = await raster(frame.svg);
  for (let k = 0; k < indices.length; k++) {
    const w = c.wallets[indices[k]];
    const id = label + ' ' + w.symbol;
    const { x, y, size, modules } = frame.qrBoxes[k];
    await testQR(nested[k], modules, w, c, id, true);
    const top = y + k * (frame.cardHeight + c.stackGap);
    check(
      id + ' composite-rgba',
      pixel(r, x + size / 2, top + (2 * size) / modules),
      [...rgb(w.color).map((ch, i) => Math.round(ch + ((rgb(c.qrPaper)[i] - ch) * c.qrOpacity) / 100)), 255],
      2,
    );
    const png = await sharp(r.data, { raw: r.info })
      .extract({ left: Math.round(x), top: Math.round(top), width: Math.round(size), height: Math.round(size) })
      .png()
      .toBuffer();
    images.push({ label: id, address: w.address, png: png.toString('base64') });
  }
}
(async () => {
  for (const qrOpacity of [0, 37, 100]) {
    // The same user-selected ink applies to both cards in a stack.
    // Use a midtone for the clear example so it contrasts with both test surfaces.
    const ink = qrOpacity === 0 ? '#747474' : '#14171F';
    const c = T.clean({
      ...T.defaults,
      wallets,
      style: 'plain',
      finish: 'solid',
      wave: false,
      qrOpacity,
      qrBorder: 0,
      qrPaper: '#FFFFFF',
      qrInk: ink,
      qrEyeColor: ink,
      qrRadius: 16,
    });
    const label = qrOpacity + '%';
    for (let i = 0; i < 2; i++) {
      const w = c.wallets[i];
      const frame = T.scene(c, i, true);
      const pop = T.qrPreview(w, c, frame);
      await testQR(pop.svg, pop.modules, w, c, label + ' popup ' + w.symbol);
      const standalone = T.qrFor(w.address, c);
      await testQR(standalone.svg, standalone.modules, w, c, label + ' unbound ' + w.symbol, true);
      await testScene(frame, c, [i], label + ' interactive');
      await testScene(T.scene(c, i, false), c, [i], label + ' svg');
    }
    await testScene(T.scene(c, 0, false, true), c, [0, 1], label + ' stack');
  }
  for (const suffix of ['margin-alpha', 'dark-module-alpha', 'composite-rgba']) {
    const rows = checks.filter((o) => o.label.endsWith(suffix));
    console.log(suffix, rows.filter((o) => o.ok).length + '/' + rows.length);
    for (const f of rows.filter((o) => !o.ok)) console.log(f.label, 'expected', f.expected, 'observed', f.actual);
  }
  const d = spawnSync(
    process.env.PYTHON || 'python3',
    [
      '-c',
      [
        'import json,sys,base64,io,zxingcpp',
        'from PIL import Image',
        'records=json.load(sys.stdin)',
        'fail=0',
        'for r in records:',
        '    im=Image.open(io.BytesIO(base64.b64decode(r["png"]))).convert("RGB")',
        '    codes=zxingcpp.read_barcodes(im,formats=zxingcpp.BarcodeFormat.QRCode)',
        '    if [b.bytes for b in codes]!=[r["address"].encode()]:',
        '        fail+=1',
        '        print(r["label"],"decode failed", [b.bytes for b in codes])',
        'print("exact QR decodes",str(len(records)-fail)+"/"+str(len(records)))',
        'sys.exit(1 if fail else 0)',
      ].join('\n'),
    ],
    { encoding: 'utf8', input: JSON.stringify(images) },
  );
  console.log(d.stdout.trim());
  if (d.stderr) console.log(d.stderr);
  if (d.status !== 0 || checks.some((c) => !c.ok)) process.exitCode = 1;
})().catch((e) => {
  console.error(e.stack.slice(0, 500));
  process.exitCode = 1;
});
