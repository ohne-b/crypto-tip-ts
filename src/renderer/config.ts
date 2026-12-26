import { COINS } from '../data/catalog';
export interface Wallet {
  name: string;
  symbol: string;
  network: string;
  address: string;
  memo?: string;
  color?: string;
}
export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Expected a project object.');
  return value as Record<string, unknown>;
}
/** tip-ts. All external data is text. Only this local catalog supplies SVG markup. */
const icoPaths: Record<string, string> = {
  copy: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/>',
  qr: '<rect x="3" y="3" width="6.5" height="6.5" rx="1.3"/><rect x="14.5" y="3" width="6.5" height="6.5" rx="1.3"/><rect x="3" y="14.5" width="6.5" height="6.5" rx="1.3"/><path d="M14 14h3v3h-3v4m7-7v3m0 4h-3"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  find: '<circle cx="10.5" cy="10.5" r="7.25"/><path d="m16 16 5 5"/>',
};
function icon(name: string, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icoPaths[name] || ''}</svg>`;
}
function esc(v: unknown) {
  return String(v ?? '').replace(
    /[&<>"']/g,
    (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]!,
  );
}
const cat = new Map(COINS.map((c) => [c.symbol, Object.freeze(c)]));
function coin(w: Pick<Wallet, 'symbol'>, mono = false) {
  const asset = cat.get(w.symbol);
  return (
    (mono ? asset?.mark : asset?.svg) ||
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="${mono ? 'currentColor' : '#27364c'}" opacity="${mono ? 0.15 : 1}"/><text x="20" y="27" fill="${mono ? 'currentColor' : 'white'}" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="bold">${esc([...w.symbol][0])}</text></svg>`
  );
}
function pack(obj: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll('/', '_').replaceAll('+', '-').replace(/=+$/, '');
}
function unpack(data: string) {
  if (!data || data.length > 350000 || !/^[a-zA-Z0-9_-]+$/.test(data)) throw Error('Invalid card data.');
  return clean(
    JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(
        Uint8Array.from(atob(data.replaceAll('_', '/').replaceAll('-', '+')), (c) => c.charCodeAt(0)),
      ),
    ),
  );
}
function isText(v: unknown, n = 48): v is string {
  return (
    typeof v === 'string' &&
    v.trim().length > 0 &&
    v.length <= n &&
    !/[\p{Cc}\p{Cf}\p{Cs}\uFFFE\uFFFF]/u.test(v)
  );
}
function isAddress(v: unknown): v is string {
  return (
    isText(v, 512) &&
    new TextEncoder().encode(v).length <= 1024 &&
    !/[\s<>\p{Default_Ignorable_Code_Point}]/u.test(v) &&
    !/[:][/][/]|[?#]|^(?:xprv|https?:|javascript:|data:|bitcoin:|ethereum:|monero:|solana:|zcash:|litecoin:|dogecoin:|lightning:|wc:)/i.test(
      v,
    )
  );
}

const base = {
  width: 480,
  height: 300,
  padding: 30,
  radius: 26,
  style: 'watermark',
  color: '#FFBD0A',
  finish: 'gradient',
  angle: 160,
  radialX: 25,
  radialY: 25,
  endColor: '',
  textColor: '',
  titleColor: '',
  accentColor: '',
  borderColor: '',
  markColor: '',
  markY: 59,
  markAngle: 0,
  showPattern: false,
  pattern: 'wave',
  patternColor: '#FFFFFF',
  patternOpacity: 16,
  patternScale: 100,
  patternAngle: 0,
  patternX: 0,
  patternY: 0,
  edgeOpacity: 32,
  subtitleSize: 15,
  icon: 'color',
  watermark: 19,
  markSize: 76,
  markSide: 'right',
  border: 1,
  showLogo: true,
  logoSize: 42,
  title: 'Support this project',
  subtitle: '',
  showTitle: true,
  typeface: 'sans',
  bodyTypeface: 'sans',
  titleCase: 'normal',
  titleSpacing: 0,
  titleSize: 26,
  align: 'left',
  addressMode: 'short',
  addressChars: 8,
  addrSize: 16,
  assetSize: 21,
  selector: 'dropdown',
  copy: 'Copy address',
  copyPosition: 'bottom',
  copySize: 'small',
  copyOpacity: 100,
  copyAlign: 'auto',
  copyIconOnly: false,
  buttonStyle: 'filled',
  buttonShape: 'rounded',
  buttonWidth: 'fit',
  triggerIcon: 'heart',
  triggerShape: 'pill',
  triggerSize: 'medium',
  triggerColor: '',
  density: 'regular',
  qrMode: 'inline',
  qrSize: 166,
  qrPosition: 'right',
  qrRadius: 16,
  qrPattern: 'rounded',
  qrEyes: 'rounded',
  qrCenter: 'auto',
  qrInk: '#14171F',
  qrEyeColor: '#14171F',
  qrPaper: '#FFFFFF',
  qrOpacity: 100,
  qrBorder: 0,
  qrBorderColor: '#14171F',
  qrMargin: 4,
  qrEcc: 'M',
  repeatHeading: false,
  stackGap: 14,
};
const validColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rgbChannels = (hex: string) =>
  hex
    .slice(1)
    .match(/../g)!
    .map((n) => parseInt(n, 16));
const luminance = (rgb: number[]) =>
  rgb.reduce((sum, n, i) => {
    const k = n / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] * (k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4);
  }, 0);
function lightness(hex: string) {
  return luminance(rgbChannels(hex));
}
export const foreground = (color: string) => (lightness(color) > 0.195 ? '#13151b' : '#ffffff');
function contrast(c: Partial<Config>) {
  return qrSurface({ ...c, qrOpacity: 100 }).contrast;
}
const patterns = Object.freeze({
  wave: 'Wave',
  flow: 'Flow',
  contours: 'Contours',
  rings: 'Rings',
  facets: 'Facets',
  weave: 'Weave',
  dots: 'Dots',
  grid: 'Grid',
  stripes: 'Stripes',
  checks: 'Checks',
  crosses: 'Crosses',
  fans: 'Fans',
  circuit: 'Circuit',
  terrazzo: 'Terrazzo',
  sunburst: 'Sunburst',
});
const options = {
  pattern: Object.keys(patterns) as (keyof typeof patterns)[],
  finish: ['solid', 'gradient', 'radial'],
  style: ['watermark', 'plain', 'corner'],
  icon: ['color', 'mono', 'white', 'badge'],
  selector: ['dropdown', 'icons', 'tabs'],
  typeface: ['sans', 'serif', 'mono'],
  bodyTypeface: ['sans', 'serif', 'mono', 'inherit'],
  titleCase: ['normal', 'upper', 'lower'],
  align: ['left', 'center', 'right'],
  markSide: ['left', 'right'],
  addressMode: ['short', 'full'],
  copyPosition: ['bottom', 'below', 'inline'],
  copySize: ['small', 'medium', 'large'],
  copyAlign: ['auto', 'left', 'center', 'right'],
  buttonStyle: ['filled', 'outline', 'soft', 'icon', 'clear'],
  buttonShape: ['rounded', 'pill', 'square'],
  buttonWidth: ['fit', 'stretch'],
  triggerIcon: ['heart', 'coin', 'wallet', 'none'],
  triggerShape: ['pill', 'rounded', 'square'],
  triggerSize: ['small', 'medium', 'large'],
  density: ['compact', 'regular', 'airy'],
  qrMode: ['inline', 'button', 'off'],
  qrPosition: ['left', 'right', 'bottom'],
  qrPattern: ['square', 'rounded', 'dots'],
  qrEyes: ['square', 'rounded', 'circle'],
  qrCenter: ['auto', 'square', 'rounded', 'circle'],
  qrEcc: ['M', 'Q', 'H'],
} as const;
export type Settings = Omit<typeof base, keyof typeof options> & {
  -readonly [K in keyof typeof options]: (typeof options)[K][number];
};
export const defaults = Object.freeze(base as Settings);
export type Config = Settings & { wallets: Wallet[] };
export type CardInput = Partial<Settings> & { wallets: Wallet[] };
export type RangeKey = keyof typeof ranges;
export const fmt = (n: number) => +n.toFixed(3);
const ranges = {
  copyOpacity: [0, 100],
  width: [300, 960],
  height: [180, 960],
  padding: [12, 56],
  radius: [0, 72],
  angle: [0, 360],
  radialX: [0, 100],
  radialY: [0, 100],
  markY: [0, 100],
  markAngle: [-180, 180],
  patternOpacity: [0, 100],
  patternScale: [50, 200],
  patternAngle: [-180, 180],
  patternX: [-100, 100],
  patternY: [-100, 100],
  edgeOpacity: [0, 100],
  subtitleSize: [12, 26],
  watermark: [0, 42],
  markSize: [30, 120],
  border: [0, 4],
  addressChars: [4, 20],
  titleSpacing: [-4, 20],
  titleSize: [16, 42],
  addrSize: [12, 22],
  assetSize: [16, 30],
  logoSize: [24, 62],
  qrSize: [100, 420],
  qrMargin: [4, 8],
  qrRadius: [0, 36],
  qrOpacity: [0, 100],
  qrBorder: [0, 4],
  stackGap: [0, 60],
} as const;
function clean(input: unknown): Config {
  const obj = record(input);
  if (!obj || !Array.isArray(obj.wallets) || !obj.wallets.length || obj.wallets.length > 64)
    throw Error('Missing wallet.');
  const wallets = obj.wallets.map((entry): Wallet => {
    const w = record(entry);
    if (
      !isText(w.symbol, 16) ||
      !isText(w.network, 48) ||
      !isText(w.name) ||
      !isAddress(w.address) ||
      (w.memo && !isText(w.memo, 128))
    )
      throw Error('Invalid wallet or address.');
    return {
      symbol: w.symbol,
      name: w.name,
      network: w.network,
      address: w.address,
      ...(isText(w.memo, 128) ? { memo: w.memo } : {}),
      ...(validColor(w.color) ? { color: w.color } : {}),
    };
  });
  const c: Config = { ...defaults, wallets };
  for (const [k, values] of Object.entries(options))
    if ((values as readonly unknown[]).includes(obj[k])) Object.assign(c, { [k]: obj[k] });
  for (const k of Object.keys(ranges) as RangeKey[]) {
    const value = obj[k];
    if (typeof value === 'number' && Number.isFinite(value))
      c[k] = clamp(Math.round(value), ranges[k][0], ranges[k][1]);
  }
  for (const k of ['repeatHeading', 'showLogo', 'showTitle', 'copyIconOnly', 'showPattern'] as const)
    if (typeof obj[k] === 'boolean') c[k] = obj[k];
  for (const [k, n] of Object.entries({ title: 72, subtitle: 140, copy: 32 }))
    if (isText(obj[k], n)) Object.assign(c, { [k]: obj[k] });
  for (const k of [
    'color',
    'endColor',
    'textColor',
    'titleColor',
    'accentColor',
    'borderColor',
    'markColor',
    'triggerColor',
    'patternColor',
    'qrInk',
    'qrEyeColor',
    'qrPaper',
    'qrBorderColor',
  ] as const)
    if (validColor(obj[k])) c[k] = obj[k].toUpperCase();
  // A 4.2 draft stored wave=true even when it was invisible on Plain or Emblem.
  // Migrate the appearance once. New styles never inherit behavior from the logo.
  if (
    obj.showPattern === undefined &&
    obj.pattern === undefined &&
    obj.wave === true &&
    c.style === 'watermark'
  ) {
    c.showPattern = true;
    c.patternOpacity = Math.round(c.watermark / 2.4);
  }
  if (obj.qrMode === undefined && typeof obj.qr === 'boolean') c.qrMode = obj.qr ? 'button' : 'off';
  return c;
}
function theme(c: Settings, w?: Pick<Wallet, 'color'>) {
  const rgb = rgbChannels(w?.color || c.color);
  const dark = luminance(rgb) < 0.195;
  const gradient = c.finish === 'gradient' || c.finish === 'radial';
  let start = rgb,
    end = rgb;
  // A wallet override owns its entire fill. For manual gradients, text
  // color is the opt-out from the original automatic contrast guard.
  if (gradient && validColor(c.endColor) && !w?.color) {
    const target = rgbChannels(c.endColor);
    if (validColor(c.textColor)) end = target;
    else {
      for (let i = 1; i <= 100; i++) {
        const mix = rgb.map((v, k) => Math.round(v + ((target[k] - v) * i) / 100));
        if (dark ? luminance(mix) > 0.195 : luminance(mix) < 0.195) break;
        end = mix;
      }
    }
  } else if (gradient) {
    const golden = rgb[0] > 230 && rgb[1] > 125 && rgb[1] < 225 && rgb[2] < 60;
    const scale = luminance(rgb) > 0.44 ? 0.14 : 0.1;
    start = golden
      ? [255, Math.min(240, rgb[1] + 23), rgb[2]]
      : rgb.map((n) => Math.round(n + (255 - n) * scale));
    end = golden
      ? [255, rgb[1] - 24, Math.max(0, rgb[2] - 10)]
      : rgb.map((n, i) => Math.round(n * (i === 1 ? 0.79 : 0.91)));

    if (dark && luminance(start) > 0.18) start = rgb;
    if (!dark && luminance(end) < 0.18) end = rgb;
  }
  const str = (a: number[]) => '#' + a.map((n) => n.toString(16).padStart(2, '0')).join('');
  const ink = validColor(c.textColor) ? c.textColor : dark ? '#ffffff' : '#13151b';
  const accent = validColor(c.accentColor) ? c.accentColor : ink;
  return {
    bg:
      c.finish === 'radial'
        ? `radial-gradient(75% 75% at ${c.radialX}% ${c.radialY}%,${str(start)},${str(end)})`
        : `linear-gradient(${c.angle}deg,${str(start)},${str(end)})`,
    ink,
    title: validColor(c.titleColor) ? c.titleColor : ink,
    accent,
    onAccent: foreground(accent),
    paper: foreground(ink),
    dark,
    start: str(start),
    end: str(end),
    tint: dark ? '#ffffff24' : '#ffffff59',
  };
}
// A fill estimate for the editor. Pattern and watermark placement can change
// the local contrast under individual letters.
export function textContrast({ start, end, ink, title }: ReturnType<typeof theme>) {
  const a = rgbChannels(start);
  const b = rgbChannels(end);
  const stops = Array.from(
    { length: 11 },
    (_, i) => luminance(a.map((v, k) => v + ((b[k] - v) * i) / 10)) + 0.05,
  );
  const minimum = (color: string) => {
    const text = lightness(color) + 0.05;
    // The continuous gradient crosses every luminance between these extremes.
    return Math.max(1, Math.min(...stops) / text, text / Math.max(...stops));
  };
  return { ink: minimum(ink), title: minimum(title) };
}
// Report contrast for consumers of the public API. It never changes the artwork.
// The viewer background for transparent previews depends only on the chosen ink.
function qrSurface(config: Partial<Config>, w?: Wallet) {
  const c = { ...defaults, ...config };
  const opacity = Number.isFinite(c.qrOpacity) ? clamp(Math.round(c.qrOpacity), 0, 100) : 100;
  const { start, end } = theme(c, w);
  const a = rgbChannels(start),
    b = rgbChannels(end);
  const limit = (fn: (a: number, b: number) => number) =>
    luminance(rgbChannels(c.qrPaper).map((v, i) => (v * opacity + fn(a[i], b[i]) * (100 - opacity)) / 100)) +
    0.05;
  const p = lightness(c.qrInk) + 0.05,
    e = lightness(c.qrEyeColor) + 0.05;
  return {
    opacity,
    qrInk: c.qrInk,
    qrEyeColor: c.qrEyeColor,
    inverted: p * e > 0.05 * 1.05,
    adjusted: false,
    contrast: Math.max(1, limit(Math.min) / Math.max(p, e), Math.min(p, e) / limit(Math.max)),
  };
}
// Original monochrome Monero artwork from Simple Icons, used for the translucent background.
const xmr = `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor" stroke="currentColor" stroke-width=".11"><path d="M12 0C5.365 0 0 5.373 0 12.015c0 1.335.228 2.607.618 3.81h3.577V5.729L12 13.545l7.805-7.815v10.095h3.577c.389-1.203.618-2.475.618-3.81C24 5.375 18.635 0 12 0zm-1.788 15.307l-3.417-3.421v6.351H1.758C3.87 21.689 7.678 24 12 24s8.162-2.311 10.245-5.764h-5.04v-6.351l-3.386 3.421-1.788 1.79-1.814-1.79h-.005z"/></svg>`;
const stamp = (w: Wallet) => (w.symbol === 'XMR' ? xmr : coin(w, true));
async function clipboard(value: string, dialog?: HTMLDialogElement) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const field = document.createElement('textarea');
    field.value = value;
    field.style.cssText = 'position:fixed;left:0;top:0;opacity:0;';
    const previous = document.activeElement;
    (dialog?.open ? dialog : document.querySelector('dialog[open]') || document.body).append(field);
    field.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {}
    field.remove();
    if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    return ok;
  }
}
function shorten(
  address: string,
  c: Pick<Settings, 'addressChars'> & Partial<Pick<Settings, 'addressMode'>>,
) {
  const points = [...address],
    n = c.addressChars;
  if (c.addressMode === 'full' || points.length <= 2 * n + 1) return address;
  return points.slice(0, n).join('') + '…' + points.slice(-n).join('');
}

export {
  cat,
  clamp,
  clean,
  clipboard,
  coin,
  contrast,
  esc,
  icon,
  isAddress,
  isText,
  lightness,
  options,
  pack,
  patterns,
  qrSurface,
  ranges,
  shorten,
  stamp,
  theme,
  unpack,
  validColor,
};
