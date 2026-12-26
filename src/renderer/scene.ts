import { FACES } from '../data/fonts';
import {
  type CardInput,
  type Config,
  clamp,
  clean,
  coin,
  defaults,
  esc,
  fmt,
  icon,
  lightness,
  qrSurface,
  type RangeKey,
  ranges,
  type Settings,
  shorten,
  stamp,
  theme,
  validColor,
  type Wallet,
} from './config';
import { patternLayer } from './patterns';
import { styledQR } from './qr';
import { tickShape } from './tick';

type Face = keyof typeof FACES;
type Theme = ReturnType<typeof theme>;
interface Zone {
  action: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  i?: number;
  tint: string;
  ring: boolean;
}
// Both the custom element and the portable SVG draw this scene in the same units.
const recent = new Map<string, ReturnType<typeof styledQR>>();
// Only the encoded artwork is expensive. Keep it reusable while editing the paper.
function qrMarks(address: string, c: Partial<Config>) {
  const key = JSON.stringify([
    address,
    c.qrEcc,
    c.qrPattern,
    c.qrEyes,
    c.qrCenter,
    c.qrMargin,
    c.qrInk,
    c.qrEyeColor,
  ]);
  if (!recent.has(key)) {
    if (recent.size >= 72) recent.delete(recent.keys().next().value!);
    recent.set(key, styledQR(address, c));
  }
  return recent.get(key)!;
}

const svgAt = (markup: string, x: number, y: number, size: number) =>
  markup.replace('<svg ', `<svg x="${fmt(x)}" y="${fmt(y)}" width="${fmt(size)}" height="${fmt(size)}" `);
const shift = (x: number, y: number, content: string) =>
  `<g transform="translate(${fmt(x)} ${fmt(y)})">${content}</g>`;
const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, attrs = '') =>
  `<rect x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}" rx="${fmt(r)}" fill="${fill}" ${attrs}/>`;
// Draw the frame inside the requested square and outside the full quiet margin.
// This changes only the viewport scale. Every encoded module stays intact.
function renderQR(
  { marks, modules }: ReturnType<typeof styledQR>,
  c: Pick<Config, 'qrPaper' | 'qrBorder' | 'qrBorderColor'>,
  size: number,
  radius: number,
  opacity: number,
) {
  const unit = modules / (size - 2 * c.qrBorder);
  const edge = c.qrBorder * unit,
    side = size * unit;
  const paper = rect(0, 0, side, side, radius * unit, c.qrPaper, `fill-opacity="${opacity / 100}"`);
  const outline = edge
    ? rect(
        edge / 2,
        edge / 2,
        side - edge,
        side - edge,
        Math.max(0, radius * unit - edge / 2),
        'none',
        `stroke="${c.qrBorderColor}" stroke-width="${fmt(edge)}"`,
      )
    : '';
  const pattern = edge ? `<g transform="translate(${fmt(edge)} ${fmt(edge)})">${marks}</g>` : marks;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Address QR code" viewBox="0 0 ${fmt(side)} ${fmt(side)}">${paper}${outline}${pattern}</svg>`;
  return { svg, modules };
}
// The standalone code has no known card beneath it. Keep the requested opacity.
function qrFor(address: string, c: Partial<Config> = {}) {
  const glyph = qrMarks(address, c);
  const value = (key: RangeKey) =>
    Number.isFinite(c[key]) ? clamp(Math.round(c[key]!), ranges[key][0], ranges[key][1]) : defaults[key];
  const size = value('qrSize'),
    qrBorder = value('qrBorder');
  const margin = (value('qrMargin') * (size - 2 * qrBorder)) / glyph.modules;
  const radius = Math.min(value('qrRadius'), Math.floor(qrBorder + 1.25 * margin));
  const style = {
    qrBorder,
    qrPaper: validColor(c.qrPaper) ? c.qrPaper : defaults.qrPaper,
    qrBorderColor: validColor(c.qrBorderColor) ? c.qrBorderColor : defaults.qrBorderColor,
  };
  return renderQR(glyph, style, size, radius, value('qrOpacity'));
}
function qrPreview(w: Wallet, c: Config, frame?: ReturnType<typeof scene>) {
  const surface = qrSurface(c, w);
  const size = frame?.qrBoxes?.[0]?.size ?? c.qrSize;
  const raw = qrFor(w.address, { ...defaults, ...c, qrSize: size });
  return { ...raw, ...surface };
}
const offset = (align: string, space: number) =>
  align === 'center' ? space / 2 : align === 'right' ? space : 0;
const track = (face: Face) => (face === 'sans' ? -0.032 : face === 'serif' ? -0.017 : 0);
function advance(ch: string, face: Face) {
  const f = FACES[face],
    g = f.glyphs[ch];
  return (g ? g[0] / f.em : 1) + track(face);
}
const measure = (t: string, size: number, face: Face = 'sans', spacing = 0) =>
  Array.from(t).reduce((w, ch, i) => w + advance(ch, face) + (i ? spacing : 0), 0) * size;
function lettering(
  text: string,
  x: number,
  y: number,
  size: number,
  face: Face = 'sans',
  fill = 'currentColor',
  spacing = 0,
) {
  if (!text) return '';
  const f = FACES[face],
    scale = size / f.em;
  const chars = Array.from(text);
  if (chars.some((ch) => !f.glyphs[ch])) {
    // Preserve shaping in scripts outside the bundled outline set.
    const tracking = spacing ? ` letter-spacing="${fmt(spacing * size)}"` : '';
    return `<text x="${fmt(x)}" y="${fmt(y)}" font-size="${fmt(size)}" font-family="${face === 'mono' ? 'monospace' : face === 'serif' ? 'serif' : 'sans-serif'}" font-weight="600" fill="${fill}"${tracking} textLength="${fmt(measure(text, size, face, spacing))}" lengthAdjust="spacingAndGlyphs">${esc(text)}</text>`;
  }
  let cursor = 0,
    paths = '';
  for (const ch of chars) {
    const [adv, d] = f.glyphs[ch];
    if (d) paths += `<path transform="translate(${cursor})" d="${d}"/>`;
    cursor += adv + Math.round(f.em * (track(face) + spacing));
  }
  return `<g fill="${fill}" transform="translate(${fmt(x)} ${fmt(y)}) scale(${scale} ${-scale})">${paths}</g>`;
}
function lines(
  text: string,
  maxWidth: number,
  baseSize: number,
  face: Face = 'sans',
  { hardWrap = false, spacing = 0 } = {},
) {
  const ideal = measure(text, baseSize, face, spacing);
  const size = ideal > maxWidth && ideal < maxWidth * 1.13 ? (baseSize * maxWidth) / ideal : baseSize;
  const rows: string[] = [];
  let line = '',
    wide = 0;
  const push = () => {
    if (line) rows.push(line);
    line = '';
    wide = 0;
  };
  const pieces = hardWrap ? Array.from(text) : text.split(/(\s+)/u);
  for (const piece of pieces) {
    if (!piece) continue;
    const next = measure(piece, size, face, spacing);
    if (wide && wide + spacing * size + next > maxWidth + 0.01) push();
    if (!wide && !hardWrap && !piece.trim()) continue;
    if (next <= maxWidth + 0.01) {
      line += piece;
      wide += next + (wide ? spacing * size : 0);
      continue;
    }
    for (const ch of piece) {
      const incr = advance(ch, face) * size;
      if (wide + spacing * size + incr > maxWidth + 0.01) push();
      line += ch;
      wide += incr + (wide ? spacing * size : 0);
    }
  }
  push();
  const pitch = size * (face === 'mono' ? 1.3 : 1.22);
  const widths = rows.map((s) => measure(s, size, face, spacing)),
    width = Math.max(0, ...widths);
  return {
    size,
    width,
    height: rows.length * pitch,
    draw(x: number, y: number, align = 'left', space = maxWidth, opacity = 1, ink = 'currentColor') {
      const body = rows
        .map((s, i) =>
          lettering(
            s,
            x + offset(align, space - widths[i]),
            y + pitch * (i + 0.5) + 0.34 * size,
            size,
            face,
            ink,
            spacing,
          ),
        )
        .join('');
      return body ? `<g opacity="${opacity}">${body}</g>` : '';
    },
  };
}
function background(c: Settings, w: Wallet, width: number, height: number, id: string) {
  const t = theme(c, w),
    W = width,
    H = height,
    r = Math.min(c.radius, H / 2);
  const theta = (c.angle * Math.PI) / 180;
  const dx = fmt(0.5 * Math.sin(theta)),
    dy = fmt(-0.5 * Math.cos(theta));
  const stops = `<stop stop-color="${t.start}"/><stop offset="1" stop-color="${t.end}"/>`;
  const grad =
    c.finish === 'radial'
      ? `<radialGradient id="${id}g" cx="${c.radialX / 100}" cy="${c.radialY / 100}" r=".75">${stops}</radialGradient>`
      : `<linearGradient id="${id}g" x1="${0.5 - dx}" y1="${0.5 - dy}" x2="${0.5 + dx}" y2="${0.5 + dy}">${stops}</linearGradient>`;
  let art = '';
  if (c.style === 'watermark') {
    const s = (c.markSize * W) / 100;
    const x = c.markSide === 'right' ? W - 0.815 * s : -0.185 * s;
    const cy = (H * (c.markY ?? 59)) / 100;
    const rotate = c.markAngle ? ` transform="rotate(${c.markAngle} ${x + s / 2} ${cy})"` : '';
    const color = validColor(c.markColor) ? c.markColor : '#ffffff';
    art = `<g${rotate} color="${color}" fill="${color}" opacity="${c.watermark / 100}">${svgAt(stamp(w), x, cy - s / 2, s)}</g>`;
  }
  art += patternLayer(c, W, H, id);
  const b = c.border;
  return (
    `<defs>${grad}<clipPath id="${id}c">${rect(0, 0, W, H, r, 'white')}</clipPath></defs>
 <g clip-path="url(#${id}c)">${rect(0, 0, W, H, 0, 'url(#' + id + 'g)')}${art}</g>` +
    (b
      ? rect(
          b / 2,
          b / 2,
          W - b,
          H - b,
          Math.max(0, r - b / 2),
          'none',
          `stroke="${validColor(c.borderColor) ? c.borderColor : 'white'}" stroke-opacity="${(c.edgeOpacity ?? 32) / 100}" stroke-width="${b}"`,
        )
      : '')
  );
}
function badge(c: Settings, w: Wallet, t: Theme, x: number, y: number, size: number, kind = c.icon) {
  const art = coin(w, kind !== 'color');
  if (kind === 'badge')
    return `<circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size / 2}" fill="${t.ink}"/><g color="${t.paper}">${svgAt(art, x + size * 0.13, y + size * 0.13, size * 0.74)}</g>`;
  return `<g color="${kind === 'white' ? '#fff' : t.ink}">${svgAt(art, x, y, size)}</g>`;
}
// Reuse the supplied glyph in the card and dialogs. Its CSS is scoped to the shadow root.
function copyGlyph(action: string, x: number, y: number, size: number, ink: string) {
  const svg = tickShape.replace('<svg ', `<svg data-feedback="${action}" `);
  return `<g color="${ink}">${svgAt(svg, x, y, size)}</g>`;
}
function copyMetrics(c: Settings, scale: number, max: number, web: boolean) {
  const beside = web && c.copyPosition === 'inline';
  const iconOnly = beside || c.copyIconOnly || c.buttonStyle === 'icon';
  const size = { small: [34, 14, 16, 12], medium: [40, 15, 19, 15], large: [48, 17, 22, 20] }[c.copySize];
  const [box, font, glyph, inset] = size.map((n) => n * scale);
  const side = Math.max(28, box);
  const gap = 7 * scale,
    qrButton = web && c.qrMode === 'button' ? side + gap : 0;
  const space = max - qrButton;
  const extras = inset * 2 + glyph + gap;
  const label = lines(c.copy, Math.max(20, space - extras), font);
  const width = iconOnly ? side : c.buttonWidth === 'stretch' ? space : Math.min(space, label.width + extras);
  const height = iconOnly ? side : Math.max(side, label.height + box - font * 1.22);
  return { beside, iconOnly, side, glyph, gap, qrButton, label, width, height, total: width + qrButton };
}
function copyPaint(c: Settings, w: Wallet, t: Theme) {
  const outlined = c.buttonStyle === 'outline';
  const factor = c.buttonStyle === 'soft' ? 0.14 : c.buttonStyle === 'clear' ? 0 : 1;
  const alpha = (factor * c.copyOpacity) / 100;
  if (outlined || alpha === 0) return { outlined, alpha, fg: t.accent };
  // Set the foreground independently so lowering the fill never fades the label.
  const blend = (w.color || c.color)
    .slice(1)
    .match(/../g)!
    .map((v, i) => {
      const ink = parseInt(t.accent.slice(1 + 2 * i, 3 + 2 * i), 16);
      return Math.round((1 - alpha) * parseInt(v, 16) + alpha * ink)
        .toString(16)
        .padStart(2, '0');
    })
    .join('');
  return { outlined, alpha, fg: lightness('#' + blend) > 0.197 ? '#13151b' : '#ffffff' };
}
function addressLayout(
  c: Settings,
  w: Wallet,
  max: number,
  scale: number,
  lead: number,
  controls: ReturnType<typeof copyMetrics> | null,
) {
  const reserve = controls?.beside ? controls.total + controls.gap : 0;
  const address = lines(shorten(w.address, c), max - reserve, c.addrSize * scale, 'mono', { hardWrap: true });
  const rowH = Math.max(address.height, reserve && controls ? controls.height : 0);
  const tagSize = controls ? Math.max(24, 26 * scale) : 0;
  const memo = lines(w.memo ? 'Memo / tag · ' + w.memo : '', max - tagSize, 13.5 * scale, 'mono', {
    hardWrap: true,
  });
  const memoH = w.memo ? Math.max(memo.height, tagSize) : 0;
  return { address, reserve, rowH, memo, memoH, tagSize, height: rowH + (memoH ? memoH + lead * 0.6 : 0) };
}
function design(c: Config, scale: number, inline: boolean, maxModules: number) {
  const W = c.width,
    pad = Math.min(c.padding, Math.floor(W * 0.105), Math.floor(c.height * 0.17));
  const inside = W - 2 * pad,
    gap = Math.round(18 * scale),
    below = inline && c.qrPosition === 'bottom';
  const qMax = Math.min(
    below ? inside : Math.floor(inside * 0.505),
    below ? 420 : Math.max(100, c.height - 2 * pad),
  );
  const qMin = Math.min(qMax, Math.max(100, 3 * maxModules + 2 * c.qrBorder)),
    q = clamp(c.qrSize, qMin, qMax);
  const rMax = Math.min(
    36,
    Math.floor(c.qrBorder + (((q - 2 * c.qrBorder) * c.qrMargin) / maxModules) * 1.25),
  );
  const max = below || !inline ? inside : inside - q - gap;
  const small = c.density === 'compact' ? 0.7 : c.density === 'airy' ? 1.32 : 1;
  const lead = 12 * scale * small;
  const badgeSize =
    c.style === 'corner' && (!inline || below) && c.showTitle
      ? Math.min(44 * scale, c.titleSize * scale * 1.22)
      : 0;
  const headSpace = max - (badgeSize ? badgeSize + 10 * scale : 0);
  const heading =
    c.titleCase === 'upper'
      ? c.title.toUpperCase()
      : c.titleCase === 'lower'
        ? c.title.toLowerCase()
        : c.title;
  const bodyFace = c.bodyTypeface === 'inherit' ? c.typeface : c.bodyTypeface;
  const head = lines(c.showTitle ? heading : '', headSpace, c.titleSize * scale, c.typeface, {
    spacing: c.titleSpacing / 100,
  });
  const sub = lines(c.subtitle, max, c.subtitleSize * scale, bodyFace);
  const headHeight = head.height + sub.height + (head.height && sub.height ? 5 * scale : 0);
  const list = c.selector !== 'dropdown' && c.wallets.length > 1;
  const picks = list ? 40 * scale + lead : 0;
  const icon = c.showLogo ? Math.min(c.logoSize * scale, max * 0.29) : 0;
  const logo = icon ? icon + 11 * scale : 0;
  const menu = !list && c.wallets.length > 1 ? 22 * scale : 0;
  const web = !inline || c.qrMode === 'inline';
  const controls = copyMetrics(c, scale, max, web);
  const actionSpace = controls.beside ? 0 : controls.height + lead;
  const wallets = c.wallets.map((w) => {
    const title = lines(w.name, max - logo - menu, c.assetSize * scale, bodyFace);
    const network = lines(w.symbol + ' · ' + w.network, max - logo, 13.5 * scale, bodyFace);
    const idH = Math.max(icon, title.height + network.height + 2 * scale);
    const live = addressLayout(c, w, max, scale, lead, controls);
    const still = addressLayout(c, w, max, scale, lead, null);
    const body = idH + lead + Math.max(still.height, web ? live.height + picks + actionSpace : 0);
    return { w, title, network, idH, live, still, body };
  });
  const maxBlock = Math.max(...wallets.map((item) => item.body));
  const minH = 2 * pad + (below ? q + lead : 0) + headHeight + (headHeight ? lead : 0) + maxBlock;
  return {
    scale,
    pad,
    W,
    q,
    qMin,
    qMax,
    rMax,
    max,
    gap,
    badgeSize,
    headSpace,
    below,
    head,
    sub,
    headHeight,
    list,
    picks,
    logo,
    icon,
    menu,
    lead,
    wallets,
    controls,
    minH,
  };
}
// Use the same geometry for all assets and both targets, including the widest memo.
// Keep the selected frame size unless its content would become illegible.
function geometry(c: Config, interactive: boolean) {
  const maxModules = Math.max(...c.wallets.map((w) => qrMarks(w.address, c).modules));
  function layout(s: number) {
    const art = design(c, s, true, maxModules);
    if (c.qrMode === 'inline') return { ...art, fitBottom: art.below ? art.q : 0 };
    const web = design(c, s, false, maxModules);
    const d = interactive ? web : art;
    d.minH = Math.max(art.minH, web.minH);
    return { ...d, fitBottom: art.below ? art.q : 0 };
  }
  let s = clamp(Math.min(c.width / 480, c.height / 300), 0.8, 1.35);
  let d = layout(s);
  for (let i = 0; d.minH > c.height + 0.01 && s > 0.719 && i < 5; i++) {
    const fixed = d.pad * 2 + (d.fitBottom ?? (d.below ? d.q : 0));
    s = Math.max(0.715, s * Math.min(0.96, (c.height - fixed) / (d.minH - fixed)));
    d = layout(s);
  }
  return { ...d, maxModules, H: Math.ceil(Math.max(c.height, d.minH)) };
}

function drawOne(
  c: Config,
  d: ReturnType<typeof geometry>,
  index: number,
  interactive: boolean,
  id: string,
  heading = true,
) {
  const {
    scale: s,
    pad,
    W,
    H,
    q,
    max,
    gap,
    below,
    head,
    sub,
    headHeight,
    list,
    picks,
    logo,
    icon: iconW,
    menu,
    lead,
    controls,
  } = d;
  const { w, title, network, idH, live, still } = d.wallets[index];
  const info = interactive ? live : still;
  const { address, reserve, rowH, memo, memoH, tagSize } = info;
  const block = idH + lead + info.height;
  const {
    beside,
    iconOnly,
    side,
    glyph,
    gap: iconGap,
    qrButton,
    label,
    width: btnWidth,
    height: btnH,
    total,
  } = controls;
  const t = theme(c, w),
    A = c.align,
    left = c.qrPosition === 'left';
  const zones: Zone[] = [];
  // Hit targets and highlights follow the very same curves as the drawn controls.
  function hit(
    action: string,
    label: string,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    { i, tint = t.ink, ring = false }: Partial<Zone> = {},
  ) {
    zones.push({ action, label, x, y, width, height, radius, tint, ring, i });
  }
  const inline = !interactive || c.qrMode === 'inline';
  const base = pad + (left && inline ? q + gap : 0);
  const x = inline ? base : pad + offset(A, W - 2 * pad - max);
  const room = below && inline ? H - 2 * pad - q - lead : H - 2 * pad;
  const belowText = interactive && c.copyPosition === 'below';
  const rowSpace = interactive && !beside ? btnH + (belowText ? lead : 0) : 0;
  const extra = room - (heading ? headHeight : 0) - block - rowSpace - (interactive ? picks : 0);
  const step = extra / 2;
  let content = background(c, w, W, H, id);
  if (heading) {
    const dx = A === 'right' && d.badgeSize ? max - d.headSpace : 0;
    content += head.draw(x + dx, pad, A, d.headSpace, 1, c.titleColor || 'currentColor');
    if (d.badgeSize) content += badge(c, w, t, A === 'right' ? x : x + max - d.badgeSize, pad, d.badgeSize);
    content += sub.draw(x, pad + head.height + (head.height ? 5 * s : 0), A, max, 0.82);
  }
  if (c.style === 'corner' && inline && !below) {
    const space = inline && !below ? (H - q) / 2 - pad * 0.7 : Math.min((W - 2 * pad - max) / 2, 64);
    const side = clamp(space - 5, 0, 48 * s);
    if (side > 10)
      content += badge(c, w, t, left && inline ? pad : W - pad - side, Math.max(8, pad * 0.65), side);
  }
  let y = (heading ? headHeight : 0) + pad + step;
  if (list && interactive) {
    const icons = c.selector === 'icons';
    const repeated = (asset: Wallet) =>
      asset && c.wallets.some((other) => other !== asset && other.symbol === asset.symbol);
    const slot = (c.wallets.some(repeated) ? 78 : icons ? 44 : 63) * s;
    const capacity = Math.max(2, Math.floor(max / slot)),
      more = c.wallets.length > capacity;
    const shown = c.wallets.slice(0, capacity - (more ? 1 : 0));
    if (!shown.includes(w)) shown[shown.length - 1] = w;
    const n = shown.length + (more ? 1 : 0),
      width = Math.min(max / n, slot * 1.15);
    const origin = x + offset(A, max - n * width),
      h = 40 * s;
    for (let j = 0; j < n; j++) {
      const asset = shown[j],
        l = origin + j * width,
        mid = l + width / 2;
      const selected = asset === w,
        hasNetwork = repeated(asset);
      const fill = selected ? t.accent : 'currentColor',
        ink = selected ? t.onAccent : t.ink;
      const tabX = l + 1,
        tabWidth = width - 3,
        tabRadius = 10 * s;
      if (!icons || selected)
        content += rect(tabX, y, tabWidth, h, tabRadius, fill, selected ? '' : 'opacity=".09"');
      if (icons && asset) {
        const radius = (hasNetwork ? 10 : 14) * s;
        content += badge(c, asset, t, mid - radius, y + (hasNetwork ? 3 : 6) * s, 2 * radius, 'color');
      } else {
        let str = asset ? asset.symbol : '+' + (c.wallets.length - shown.length);
        if (measure(str, 11 * s) > width - 8) str = Array.from(str).slice(0, 4).join('') + '…';
        const sz = Math.min(14 * s, (width - 8) / measure(str, 1));
        content += lettering(
          str,
          mid - measure(str, sz) / 2,
          y + h / 2 + sz * 0.34 - (hasNetwork ? 7 * s : 0),
          sz,
          'sans',
          ink,
        );
      }
      if (hasNetwork) {
        let label = asset.network;
        if (measure(label, 10 * s) > width - 6) label = Array.from(label).slice(0, 7).join('') + '…';
        const sz = Math.min(11.5 * s, (width - 6) / measure(label, 1));
        content += lettering(label, mid - measure(label, sz) / 2, y + 35 * s, sz, 'sans', ink);
      }
      hit(
        asset ? 'select' : 'choose',
        asset ? asset.name + ' on ' + asset.network : 'All currencies',
        tabX,
        y,
        tabWidth,
        h,
        tabRadius,
        { i: asset ? c.wallets.indexOf(asset) : undefined, tint: ink },
      );
    }
    y += picks;
  }
  const blockW = Math.max(title.width + menu, network.width) + logo;
  const bx = x + offset(A, max - blockW),
    ty = y + (idH - title.height - network.height - 2 * s) / 2;
  if (iconW) content += badge(c, w, t, bx, y + (idH - iconW) / 2, iconW);
  content += title.draw(bx + logo, ty);
  content += network.draw(bx + logo, ty + title.height + 2 * s, 'left', max, 0.92);
  if (menu && interactive) {
    content += svgAt(
      icon('chevron').replace('width="20" height="20" ', ''),
      bx + logo + title.width + 4 * s,
      ty + title.height / 2 - 8 * s,
      18 * s,
    );
    hit(
      'choose',
      'Choose currency, ' + w.name + ' on ' + w.network,
      bx - 4,
      y - 3,
      blockW + 8,
      idH + 6,
      10 * s,
    );
  }
  y += idH + lead;
  const origin = x + offset(A, max - address.width - reserve);
  const textY = y + (rowH - address.height) / 2;
  // This is passive artwork. No transparent button, tooltip or tabindex covers the address.
  const addressBox = { x: origin, y: textY, width: address.width, height: address.height };
  content += address.draw(origin, textY, A, address.width, 0.96);
  if (w.memo) {
    const top = y + rowH + lead * 0.6;
    const left = x + offset(A, max - memo.width - tagSize);
    content += memo.draw(left, top + (memoH - memo.height) / 2, A, memo.width);
    if (interactive) {
      const start = left + memo.width;
      const size = tagSize * 0.61;
      content += copyGlyph('memo', start + (tagSize - size) / 2, top + (memoH - size) / 2, size, t.ink);
      hit(
        'memo',
        'Copy memo or tag ' + w.memo,
        start,
        top + (memoH - tagSize) / 2,
        tagSize,
        tagSize,
        tagSize * 0.26,
      );
    }
  }
  if (interactive) {
    const align = c.copyAlign === 'auto' ? A : c.copyAlign;
    const bx = beside ? origin + address.width + iconGap : x + offset(align, max - total);
    const by = beside ? y + (rowH - btnH) / 2 : belowText ? y + info.height + lead : room + pad - btnH;
    const radius =
      c.buttonShape === 'square'
        ? 2 * s
        : c.buttonShape === 'pill'
          ? btnH / 2
          : Math.min(btnH * 0.28, 12 * s);
    const { outlined, alpha, fg } = copyPaint(c, w, t);
    if (alpha > 0)
      content += rect(
        bx,
        by,
        btnWidth,
        btnH,
        radius,
        outlined ? 'none' : t.accent,
        `opacity="${fmt(alpha)}"` + (outlined ? ` stroke="${t.accent}" stroke-width="1.6"` : ''),
      );
    const mid = by + btnH / 2;
    const rowX = bx + (btnWidth - glyph - (iconOnly ? 0 : iconGap + label.width)) / 2;
    content += copyGlyph('copy', rowX, mid - glyph / 2, glyph, fg);
    if (!iconOnly)
      content += label.draw(rowX + glyph + iconGap, mid - label.height / 2, 'left', label.width, 1, fg);
    hit('copy', c.copy, bx, by, btnWidth, btnH, radius, { tint: fg });
    if (qrButton) {
      const left = bx + btnWidth + iconGap,
        sz = side * 0.52;
      content +=
        rect(left, by, side, btnH, radius, t.accent, 'opacity=".12"') +
        `<g color="${t.ink}">${svgAt(icon('qr').replace('width="20" height="20" ', ''), left + (side - sz) / 2, mid - sz / 2, sz)}</g>`;
      hit('qr', 'Show QR code', left, by, side, btnH, radius);
    }
  }
  let qrBox = null;
  if (inline) {
    const X = below ? (W - q) / 2 : left ? pad : W - pad - q,
      Y = below ? H - pad - q : (H - q) / 2;
    const r = Math.min(c.qrRadius, d.rMax);
    const { svg, modules } = renderQR(qrMarks(w.address, c), c, q, r, c.qrOpacity);
    content += svgAt(svg, X, Y, q);
    qrBox = { x: X, y: Y, size: q, modules };
    if (interactive)
      hit('qr', 'Enlarge QR code for ' + w.symbol + ' on ' + w.network, X, Y, q, q, r, { ring: true });
  }
  const alt = [
    heading && c.showTitle ? c.title : '',
    heading ? c.subtitle : '',
    w.name,
    w.symbol,
    w.network,
    shorten(w.address, c),
    w.memo ? 'Memo / tag ' + w.memo : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return { content: `<g color="${t.ink}" fill="${t.ink}">${content}</g>`, zones, qrBox, addressBox, alt };
}
function scene(input: CardInput, index = 0, interactive = false, stack = false) {
  const c = clean(input),
    d = geometry(c, interactive),
    { W, H } = d;
  const items = stack && !interactive ? c.wallets.map((_, i) => i) : [c.wallets[index] ? index : 0];
  const height = (H + c.stackGap) * items.length - c.stackGap;
  const frames = items.map((i, k) => drawOne(c, d, i, interactive, 'tc' + k, k === 0 || c.repeatHeading));
  const label = esc(frames.map((f) => f.alt).join(' | '));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" role="img" aria-label="${label}"><title>${label}</title>${frames.map((item, i) => shift(0, i * (H + c.stackGap), item.content)).join('')}</svg>`;
  return {
    svg,
    width: W,
    height,
    cardHeight: H,
    qrSize: d.q,
    qrBounds: [d.qMin, d.qMax],
    radiusLimit: d.rMax,
    maxModules: d.maxModules,
    addressBox: frames[0].addressBox,
    zones: frames[0].zones,
    qrBoxes: frames.map((item) => item.qrBox),
  };
}
const readmeSVG = (c: CardInput) => scene(c, 0, false, true).svg;

export { background, badge, lettering, measure, qrFor, qrPreview, readmeSVG, scene };
