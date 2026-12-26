import { foreground, isText, validColor } from '../renderer/config';

export const badgeStyles = ['flat', 'flat-square', 'plastic', 'for-the-badge'] as const;
export const badgeLogos = {
  bitcoin: 'BTC',
  ethereum: 'ETH',
  monero: 'XMR',
  solana: 'SOL',
  litecoin: 'LTC',
  dogecoin: 'DOGE',
} as const;
export type BadgeOptions = {
  label: string;
  message: string;
  style: (typeof badgeStyles)[number];
  left: string;
  right: string;
  logo?: keyof typeof badgeLogos | '';
};

export function readBadge(input: unknown): BadgeOptions | null {
  if (!input || typeof input !== 'object') return null;
  const { label, message, style, left, right, logo = '' } = input as BadgeOptions;
  if (
    (label !== '' && !isText(label, 36)) ||
    !isText(message, 48) ||
    !badgeStyles.includes(style) ||
    !validColor(left) ||
    !validColor(right) ||
    typeof logo !== 'string' ||
    (logo !== '' && !Object.hasOwn(badgeLogos, logo))
  )
    return null;
  return { label, message, style, left, right, logo };
}

// Only explicitly chosen badge settings go into the public image URL.
// Use the label override to avoid ambiguous adjacent separators in two-part badges.
export function shieldsImage(options: BadgeOptions) {
  if (!readBadge(options)) return '';
  const { label, message, style, left, right, logo } = options;
  const text = encodeURIComponent(message.trim().replaceAll('_', '__').replaceAll('-', '--'))
    .replaceAll('(', '%28')
    .replaceAll(')', '%29');
  const query = new URLSearchParams({ style });
  if (label.trim()) {
    query.set('label', label.trim());
    query.set('labelColor', left.slice(1));
  }
  if (logo) {
    query.set('logo', logo);
    query.set('logoColor', foreground(label.trim() ? left : right).slice(1));
  }
  return 'https://img.shields.io/badge/' + text + '-' + right.slice(1) + '?' + query;
}

export function badgeMarkdown(options: BadgeOptions, link: string) {
  const label = [options.label, options.message]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' ');
  return linkedBadge(label, shieldsImage(options), link);
}

export function linkedBadge(label: string, image: string, link: string) {
  if (!image || !link) return '';
  const alt = label.replace(/[\\![\]<>*_`&~]/g, '\\$&');
  return '[![' + alt + '](' + image + ')](' + link.replaceAll('&', '&amp;') + ')';
}
