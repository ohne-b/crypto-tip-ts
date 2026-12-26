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
  const style = (values: Style, customizable = false) => {
    if (react) {
      const entries = Object.entries(values).map(([key, value]) => key + ': ' + literal(value));
      if (customizable) entries.push('...style');
      return '{{ ' + entries.join(', ') + ' }}';
    }
    return (
      '"' +
      Object.entries(values)
        .map(([name, value]) => name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) + ':' + value)
        .join(';') +
      '"'
    );
  };
  const frameStyle = style(
    {
      display: 'block',
      border: '0',
      width: '100%',
      maxWidth: width + 'px',
      aspectRatio: width + ' / ' + height,
    },
    display === 'Card',
  );
  const title = config.showTitle ? config.title : 'Tip card';
  const source = 'src' in frame ? frame.src : frame.srcDoc;
  const binding = 'src' in frame ? 'src={cardUrl}' : 'srcDoc={cardHtml}';
  // Keep the large snapshot out of the component body, especially offline.
  const data = react ? `const ${'src' in frame ? 'cardUrl' : 'cardHtml'} = ${literal(source)};` : '';
  const card = react
    ? `<iframe
  title={title}${display === 'Card' ? '\n  className={className}' : ''}
  ${binding}
  style=${frameStyle}
  loading="lazy"
  referrerPolicy="no-referrer"
  allow="clipboard-write"
/>`
    : `<iframe title="${esc(title)}" src="${esc(source)}" style=${frameStyle} loading="lazy" referrerpolicy="no-referrer" allow="clipboard-write"></iframe>`;
  if (display === 'Card')
    return react
      ? `export default function TipCard({ className, style, title = ${literal(title)} }) {
  return (
    ${card.replaceAll('\n', '\n    ')}
  );
}

${data}`
      : card;

  const { path, iconSize, gap, color, background, fontSize, borderRadius, padding } = triggerStyle(config);
  const trigger = style(
    {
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
    },
    true,
  );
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
  const markup = `<button type="button" ${target}=${id}${react ? ' className={className}' : ''} style=${trigger}>${icon}${react ? '{label}' : esc(label)}</button>
<div popover="auto" id=${id} style=${popup}>
  <button type="button" ${target}=${id} ${action}="hide" style=${close}>Close</button>
  ${card.replaceAll('\n', '\n  ')}
</div>`;
  return react
    ? `'use client';
import { useId } from 'react';

export default function TipButton({
  className,
  style,
  title = ${literal(title)},
  label = ${literal(label)},
}) {
  const id = useId();
  return (
    <>
      ${markup.replaceAll('\n', '\n      ')}
    </>
  );
}

${data}`
    : markup;
}
