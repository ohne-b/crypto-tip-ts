import type { Draft } from '../editor/project';
import {
  type Config,
  cat,
  clamp,
  clean,
  defaults,
  esc,
  type Settings,
  type Wallet,
} from '../renderer/config';
import { qrPreview, scene } from '../renderer/scene';
import { linkSnapshot } from '../renderer/snapshot';
export function normalizeBase(v: string) {
  try {
    const u = new URL(v.trim());
    if (
      u.protocol !== 'https:' &&
      !(u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname))
    )
      return '';
    if (u.username || u.password || /[?#]/.test(u.href) || u.hostname.endsWith('.chatgpt.site')) return '';
    return u.href
      .replace(/\/index\.html$/i, '/')
      .replace(/\/*$/, '/')
      .replaceAll('(', '%28')
      .replaceAll(')', '%29');
  } catch {
    return '';
  }
}

export function download(name: string, type: string, data: string | Blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 54) || 'crypto';
const plain = (s: string) =>
  s
    .replace(/[^\p{L}\p{N} _.,+-]/gu, ' ')
    .replace(/ +/g, ' ')
    .trim();
function mdCode(s: string) {
  const d = String.fromCharCode(96);
  let mark = d;
  while (s.includes(mark)) mark += d;
  // CommonMark removes one space from each end when both are present.
  const pad = mark.length > 1 || (s.startsWith(' ') && s.endsWith(' ')) ? ' ' : '';
  return mark + pad + s + pad + mark;
}
type Target = number | 'all';
type Format = 'web' | 'link' | 'qr' | 'svg' | 'button';
type Scope = 'all' | 'selected';
const walletTag = (w: Wallet) => slug(w.symbol + '-' + w.network).replace(/^([a-z0-9]+)-\1$/, '$1');

// Size the standalone image to an integer number of pixels per module.
// The scan checker can also use this artwork at the widget's dialog size.
export function qrImage(c: Config, w: Wallet, size?: number) {
  const raw = qrPreview(w, c);
  const width = size ?? raw.modules * Math.ceil(650 / raw.modules);
  return {
    width,
    height: width,
    svg: raw.svg.replace('<svg ', `<svg width="${width}" height="${width}" `),
    art: raw.svg,
    inverted: raw.inverted,
    modules: raw.modules,
  };
}

// Validate once for a whole batch. Every output uses the same wallet order and settings.
export function prepareExports(state: Draft) {
  if (!state.wallets.length || state.wallets.some((w) => w.address.includes('-not-a-wallet-')))
    throw Error('Add a receiving address first.');
  const c = clean(state);
  const { buttonLabel, mdAddresses } = state;
  const index = (target: Target) => clamp(Math.trunc(Number(target)) || 0, 0, c.wallets.length - 1);
  function web(target: Target, button = false, base = '', scope: Scope = 'all') {
    const idx = index(target);
    const w = c.wallets[idx];
    const wallets = scope === 'selected' ? [w] : [w, ...c.wallets.filter((_, i) => i !== idx)];
    const config = { ...c, wallets };
    const compact = Object.fromEntries(
      Object.entries(config).filter(([key, value]) => defaults[key as keyof Settings] !== value),
    );
    const data = esc(JSON.stringify(compact)).replaceAll('&quot;', '"');
    const card = `<tip-ts data-config='${data}'></tip-ts>`;
    const markup = button
      ? `<tip-button label="${esc(buttonLabel)}" data-config='${data}'></tip-button>`
      : card;
    const html = '<script defer src="./tip-ts.js"></script>\n' + markup;
    const url = normalizeBase(base);
    const hosted = url ? html.replace('./tip-ts.js', () => esc(url + 'tip-ts.js')) : '';
    return {
      kind: 'web' as const,
      config,
      w,
      html,
      card,
      markup,
      hosted,
      link: url ? url + '#give=' + linkSnapshot(compact) : '',
    };
  }
  function qr(target: Target) {
    const w = c.wallets[index(target)];
    return {
      w,
      kind: 'qr' as const,
      filename: 'qr-' + walletTag(w) + '.svg',
      ...qrImage(c, w),
    };
  }
  function readme(target: Target) {
    const idx = index(target);
    const w = c.wallets[idx];
    const stack = target === 'all';
    const ws = stack ? c.wallets : [w];
    const frame = scene(c, idx, false, stack);
    const filename = stack ? 'donate.svg' : 'donate-' + walletTag(w) + '.svg';
    const alt = stack
      ? 'Crypto donations in ' + ws.length + ' wallets'
      : plain('Donate with ' + w.symbol + ' on ' + w.network);
    let markdown = '![' + alt + '](./' + filename + ')';
    if (mdAddresses)
      for (const item of ws)
        markdown +=
          '\n\n' +
          plain(item.symbol) +
          ' on ' +
          plain(item.network) +
          '  \n' +
          mdCode(item.address) +
          (item.memo ? '  \nMemo or tag ' + mdCode(item.memo) : '');
    return {
      w,
      kind: 'svg' as const,
      ws,
      filename,
      markdown,
      svg: frame.svg,
      width: frame.width,
      height: frame.height,
      dense: frame.qrSize - 2 * c.qrBorder < frame.maxModules * 3,
    };
  }
  return { web, qr, readme };
}

export function outputData(state: Draft, type: Format, target: Target, base = '', scope: Scope = 'all') {
  const outputs = prepareExports(state);
  if (type === 'qr') return outputs.qr(target);
  if (type === 'svg') return outputs.readme(target);
  return outputs.web(target, type === 'button', base, scope);
}
export type Output = ReturnType<typeof outputData>;
type ImageOutput = Exclude<Output, { kind: 'web' }>;
export function portable(config: Config, source: string) {
  const used = [...new Set(config.wallets.map((w) => w.symbol))]
    .map((symbol) => cat.get(symbol))
    .filter(Boolean);
  return '(' + source + ')(' + JSON.stringify(used) + ');';
}
export function singlePage(out: Extract<Output, { kind: 'web' }>, runtime: string, framed = false) {
  const source = portable(out.config, runtime).replace(/<\/script/gi, '<\\/script');
  const body = framed
    ? 'margin:0;background:transparent;overflow:hidden'
    : 'box-sizing:border-box;background:#151619;display:grid;place-items:center;margin:0;min-height:100vh;min-height:100svh;padding:20px;grid-template-columns:minmax(0,1fr)';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(out.config.title)}</title>
<style>body{${body}}</style></head><body>
${framed ? out.card : out.markup}
<script>${source}</script></body></html>`;
}
export function pngScales({ width, height }: Pick<ImageOutput, 'width' | 'height'>) {
  return [1, 2, 3, 4, 6, 8].filter(
    (scale) => width * height * scale ** 2 <= 16_000_000 && Math.max(width, height) * scale <= 8192,
  );
}

export async function pngDownload(out: ImageOutput, scale: number) {
  if (!pngScales(out).includes(scale)) throw Error('Choose a smaller PNG size or use SVG.');
  const width = out.width * scale,
    height = out.height * scale;
  const img = new Image(),
    url = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' }));
  try {
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw Error('Your browser could not draw this PNG. Try a smaller size.');
    context.drawImage(img, 0, 0, width, height);
    const file = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!file) throw Error('Your browser could not create this PNG. Try a smaller size.');
    download(out.filename.replace(/svg$/, 'png'), 'image/png', file);
  } finally {
    URL.revokeObjectURL(url);
  }
}
