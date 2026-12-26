import { type Config, esc, isText, theme, validColor } from '../renderer/config';
import { lettering, measure } from '../renderer/scene';
import { triggerStyle } from '../renderer/trigger';

export const badgeLabel = (text: string) => (isText(text, 48) ? text.trim() : 'Leave a tip');

/** A small, script-free README link. The destination lives in the Markdown. */
export function tipBadge(config: Config, text: string) {
  const { start, end } = theme(config, config.wallets[0]);
  const { path, color } = triggerStyle(config);
  const label = badgeLabel(text);
  const left = path ? 36 : 18;
  const width = Math.ceil(left + 18 + measure(label, 14, config.typeface));
  const height = { small: 30, medium: 36, large: 44 }[config.triggerSize];
  const radius = { square: 2, rounded: 8, pill: 18 }[config.triggerShape];
  const stops = `<stop stop-color="${start}"/><stop offset="1" stop-color="${end}"/>`;
  const gradient =
    config.finish === 'radial'
      ? `<radialGradient id="fill" cx="${config.radialX}%" cy="${config.radialY}%" r="75%">${stops}</radialGradient>`
      : `<linearGradient id="fill" x2="0" y2="1">${stops}</linearGradient>`;
  const fill = validColor(config.triggerColor) ? config.triggerColor : 'url(#fill)';
  const icon = path
    ? `<path transform="translate(11 6) scale(.75)" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" d="${path}"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round((width * height) / 36)}" height="${height}" viewBox="0 0 ${width} 36" role="img" aria-label="${esc(label)}">
 <defs>${gradient}</defs>
 <rect width="${width}" height="36" rx="${radius}" fill="${fill}"/>
 ${icon}
 ${lettering(label, left, 23, 14, config.typeface, color)}</svg>`;
}
