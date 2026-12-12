import { tipQRCore } from '../vendor/qr.js';
import type { Config } from './config';
// UTF-8 with explicit ECI for non-ASCII text. Four quiet modules on every side.
export function tipQR(text: string) {
  if (typeof text !== 'string' || !text) throw new TypeError('Missing QR content');
  const { QrCode, QrSegment } = tipQRCore;
  const segments = QrSegment.makeSegments(text);
  if (/[\u0080-\uFFFF]/.test(text)) segments.unshift(QrSegment.makeEci(26));
  const qr = QrCode.encodeSegments(segments, QrCode.Ecc.MEDIUM);
  const size = qr.size + 8;
  let path = '';
  for (let y = 0; y < qr.size; y++) {
    let x = 0;
    while (x < qr.size) {
      if (!qr.getModule(x, y)) {
        x++;
        continue;
      }
      const start = x;
      while (x < qr.size && qr.getModule(x, y)) x++;
      path += `M${start + 4} ${y + 4}h${x - start}v1H${start + 4}z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Address QR code" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0H${size}V${size}H0Z"/><path fill="#000" d="${path}"/></svg>`;
}
// Requires the bundled Project Nayuki QR encoder (qr.js). All coordinates below
// are integer half-modules so rounded joins and dots stay compact in the SVG.
export function styledQR(address: string, config: Partial<Config> = {}) {
  if (typeof address !== 'string' || !address) throw new TypeError('Missing QR content');
  const { QrCode, QrSegment } = tipQRCore;
  const ecc =
    config.qrEcc === 'H' ? QrCode.Ecc.HIGH : config.qrEcc === 'Q' ? QrCode.Ecc.QUARTILE : QrCode.Ecc.MEDIUM;
  const segments = QrSegment.makeSegments(address);
  if (/[\u0080-\uFFFF]/.test(address)) segments.unshift(QrSegment.makeEci(26));
  const code = QrCode.encodeSegments(segments, ecc, 1, 40, -1, false);
  const hex = (v: unknown, fallback: string) =>
    typeof v === 'string' && /^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(v) ? v : fallback;
  const ink = hex(config.qrInk, '#101216');
  const eye = hex(config.qrEyeColor, ink);
  const margin = Number.isFinite(config.qrMargin)
    ? Math.max(4, Math.min(8, Math.round(config.qrMargin!)))
    : 4;
  const n = code.size,
    modules = n + margin * 2;
  const dots = config.qrPattern === 'dots',
    rounded = config.qrPattern === 'rounded';
  const shapes = new Uint8Array(n * n);

  // Keep timing, format, and version cells square. Mark the finder and alignment
  // footprints as reserved so their rings can be drawn once, separately.
  function reserve(x: number, y: number, w: number, h: number, type = 1) {
    for (let j = y; j < y + h; j++) shapes.fill(type, j * n + x, j * n + x + w);
  }
  if (dots || rounded) {
    reserve(0, 0, 9, 9);
    reserve(n - 8, 0, 8, 9);
    reserve(0, n - 8, 9, 8);
    reserve(0, 6, n, 1);
    reserve(6, 0, 1, n);
    if (code.version >= 7) {
      reserve(n - 11, 0, 3, 6);
      reserve(0, n - 11, 6, 3);
    }
  }
  const centers = code.getAlignmentPatternPositions();
  const alignments = [];
  for (const x of centers)
    for (const y of centers) {
      // Exclude just the three finder corners, even in higher versions.
      if ((x === 6 && (y === 6 || y === n - 7)) || (y === 6 && x === n - 7)) continue;
      reserve(x - 2, y - 2, 5, 5, 2);
      alignments.push([2 * (x - 2), 2 * (y - 2)]);
    }
  reserve(0, 0, 7, 7, 2);
  reserve(n - 7, 0, 7, 7, 2);
  reserve(0, n - 7, 7, 7, 2);

  let solid = '',
    data = '';
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      const kind = shapes[y * n + x];
      if (kind === 2 || !code.getModule(x, y)) {
        x++;
        continue;
      }
      if (dots && kind === 0) {
        // Non-zero segments keep round caps in engines that discard length-zero strokes.
        data += 'M' + (2 * x + 1) + ' ' + (2 * y + 1) + 'h.01';
        x++;
        continue;
      }
      const start = x++;
      while (x < n && shapes[y * n + x] === kind && code.getModule(x, y)) x++;
      const a = 2 * start,
        b = 2 * x,
        top = 2 * y;
      if (!rounded || kind === 1) {
        solid += 'M' + a + ' ' + top + 'H' + b + 'v2H' + a + 'z';
        continue;
      }
      // Round exposed corners, sharing a straight seam with adjacent dark modules.
      const l = !code.getModule(start - 1, y),
        r = !code.getModule(x, y);
      const tl = l && !code.getModule(start, y - 1),
        tr = r && !code.getModule(x - 1, y - 1);
      const bl = l && !code.getModule(start, y + 1),
        br = r && !code.getModule(x - 1, y + 1);
      data +=
        'M' +
        (a + Number(tl)) +
        ' ' +
        top +
        'H' +
        (b - Number(tr)) +
        (tr ? 'q1 0 1 1' : 'v1') +
        (br ? 'q0 1-1 1' : 'v1') +
        'H' +
        (a + Number(bl)) +
        (bl ? 'q-1 0-1-1' : 'v-1') +
        (tl ? 'q0-1 1-1' : 'v-1') +
        'z';
    }
  }

  // Both markers have a one-module ring and a one-module gap. The center
  // spans three modules on a finder and one module on an alignment pattern.
  function marker(x: number, y: number, small = false) {
    const extent = small ? 10 : 14;
    const box = (d: number, radius: number) => {
      const side = extent - 2 * d,
        line = side - 2 * radius;
      const a = x + d,
        b = y + d;
      if (!radius) return `M${a} ${b}h${side}v${side}h-${side}Z`;
      const arc = 'a' + radius + ' ' + radius + ' 0 0 1 ';
      return `M${a + radius} ${b}h${line}${arc}${radius} ${radius}v${line}${arc}-${radius} ${radius}h-${line}${arc}-${radius} -${radius}v-${line}${arc}${radius} -${radius}Z`;
    };
    // The alignment marker has no surrounding separator. Cap rounding to
    // keep the center of each of its four corner cells dark, even on Circle.
    const circle = config.qrEyes === 'circle';
    const soft = config.qrEyes === 'rounded';
    const [outer, inner, center] = small
      ? circle
        ? [3, 1.65, 1]
        : soft
          ? [2.2, 1.15, 0.45]
          : [0, 0, 0]
      : circle
        ? n >= 45
          ? [4.3, 2.6, 2.75]
          : [5.5, 3, 3]
        : soft
          ? [3.4, 1.7, 1.35]
          : [0, 0, 0];
    const middle =
      config.qrCenter === 'circle'
        ? small
          ? 1
          : 3
        : config.qrCenter === 'rounded'
          ? small
            ? 0.45
            : 1.35
          : config.qrCenter === 'square'
            ? 0
            : center;
    return box(0, outer) + box(2, inner) + box(4, middle);
  }
  const eyes =
    marker(0, 0) +
    marker(2 * n - 14, 0) +
    marker(0, 2 * n - 14) +
    alignments.map(([x, y]) => marker(x, y, true)).join('');
  const snap = ' shape-rendering="crispEdges"';
  const smooth = [config.qrEyes, config.qrCenter].some((shape) => shape === 'circle' || shape === 'rounded');
  const marks = `<g transform="translate(${margin} ${margin}) scale(.5)"><path fill="${ink}"${snap} d="${solid}"/>${data ? `<path ${dots ? `fill="none" stroke="${ink}" stroke-width="1.99" stroke-linecap="round"` : `fill="${ink}"`} d="${data}"/>` : ''}<path fill="${eye}" fill-rule="evenodd"${smooth ? '' : snap} d="${eyes}"/></g>`;
  return { marks, modules };
}
