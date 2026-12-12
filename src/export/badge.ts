import { type Config, esc, theme } from '../renderer/config';
import { lettering, measure } from '../renderer/scene';

/** A small, script-free README link. The destination lives in the Markdown. */
export function tipBadge(config: Config, text: string) {
  const { ink, start, end } = theme(config, config.wallets[0]);
  const label = text.trim() || 'Leave a tip';
  const width = Math.ceil(54 + measure(label, 14, config.typeface));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="36" viewBox="0 0 ${width} 36" role="img" aria-label="${esc(label)}">
 <defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="${start}"/><stop offset="1" stop-color="${end}"/></linearGradient></defs>
 <rect width="${width}" height="36" rx="18" fill="url(#fill)"/>
 <path transform="translate(11 6) scale(.75)" fill="none" stroke="${ink}" stroke-width="2" stroke-linejoin="round" d="M12 20.5 3.8 12A5.4 5.4 0 0 1 12 5a5.4 5.4 0 0 1 8.2 7Z"/>
 ${lettering(label, 36, 23, 14, config.typeface, ink)}</svg>`;
}
