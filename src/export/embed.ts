import { esc } from '../renderer/config';
import { scene } from '../renderer/scene';
import { triggerStyle } from '../renderer/trigger';
import { normalizeBase, type Output, singlePage } from './files';

export function deployment(url: URL) {
  if (url.protocol !== 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return '';
  return normalizeBase(new URL('./', url).href);
}
export const publishedBase = typeof location === 'undefined' ? '' : deployment(new URL(location.href));

type WebOutput = Extract<Output, { kind: 'web' }>;
type Style = Record<string, string>;

// Keep every user-supplied string in a quoted text context, even inside JSX.
function literal(text: string) {
  return JSON.stringify(text).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e');
}

export function embedCode(
  out: WebOutput,
  base: string,
  framework: 'HTML' | 'React',
  display: 'Card' | 'Tip button',
  label: string,
) {
  const url = normalizeBase(base);
  if (!url || !out.link) return '';
  const src = url + 'embed.html#' + out.link.split('#give=')[1];
  return renderEmbed(out, framework, display, label, { src });
}

export function standaloneReact(out: WebOutput, runtime: string, button: boolean, label: string) {
  return renderEmbed(out, 'React', button ? 'Tip button' : 'Card', label, {
    srcDoc: singlePage(out, runtime, true),
  });
}

function renderEmbed(
  out: WebOutput,
  framework: 'HTML' | 'React',
  display: 'Card' | 'Tip button',
  label: string,
  frame: { src: string } | { srcDoc: string },
) {
  const { config } = out;
  const { width, height } = scene(config, 0, true);
  const react = framework === 'React';
  const attr = (text: string) => (react ? '{' + literal(text) + '}' : '"' + esc(text) + '"');
  const style = (values: Style) =>
    react
      ? '{' + JSON.stringify(values) + '}'
      : '"' +
        Object.entries(values)
          .map(([name, value]) => name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) + ':' + value)
          .join(';') +
        '"';
  const frameStyle = style({
    display: 'block',
    border: '0',
    width: '100%',
    maxWidth: width + 'px',
    aspectRatio: width + ' / ' + height,
  });
  const title = attr(config.showTitle ? config.title : 'Tip card');
  const policy = react ? 'referrerPolicy' : 'referrerpolicy';
  const source = 'src' in frame ? 'src=' + attr(frame.src) : 'srcDoc=' + attr(frame.srcDoc);
  const card = `<iframe title=${title} ${source} style=${frameStyle} loading="lazy" ${policy}="no-referrer" allow="clipboard-write"></iframe>`;
  if (display === 'Card')
    return react
      ? `export default function TipCard() {
  return (
    ${card}
  );
}`
      : card;

  const { path, iconSize, gap, color, background, fontSize, borderRadius, padding } = triggerStyle(config);
  const trigger = style({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    font: '600 ' + fontSize + '/1.3 system-ui,sans-serif',
    letterSpacing: '-0.02em',
    border: '0',
    color,
    background,
    borderRadius,
    padding,
    gap,
    overflowWrap: 'anywhere',
  });
  const icon = path
    ? `<svg width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" ${react ? 'strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"' : 'stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'} aria-hidden="true"><path d="${path}"/></svg>`
    : '';
  const popup = style({
    width: `min(${width}px,92vw)`,
    maxHeight: '92dvh',
    padding: '0',
    border: '0',
    background: 'transparent',
    margin: 'auto',
  });
  const close = style({
    display: 'block',
    margin: '0 0 8px auto',
    border: '0',
    borderRadius: '6px',
    padding: '8px 12px',
    font: '500 14px system-ui,sans-serif',
    color: 'white',
    background: '#191d26',
    cursor: 'pointer',
  });
  const id = react ? '{id}' : '"tip-' + crypto.getRandomValues(new Uint32Array(2)).join('-') + '"';
  const target = react ? 'popoverTarget' : 'popovertarget';
  const action = react ? 'popoverTargetAction' : 'popovertargetaction';
  const markup = `<button type="button" ${target}=${id} style=${trigger}>${icon}${react ? '{' + literal(label) + '}' : esc(label)}</button>
<div popover="auto" id=${id} style=${popup}>
  <button type="button" ${target}=${id} ${action}="hide" style=${close}>Close</button>
  ${card}
</div>`;
  return react
    ? `'use client';
import { useId } from 'react';

export default function TipButton() {
  const id = useId();
  return (
    <>
      ${markup.replaceAll('\n', '\n      ')}
    </>
  );
}`
    : markup;
}
