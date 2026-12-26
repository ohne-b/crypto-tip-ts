import { isText, validColor } from '../renderer/config';

export const badgeStyles = ['flat', 'flat-square', 'plastic', 'for-the-badge'] as const;
export type BadgeOptions = {
  label: string;
  message: string;
  style: (typeof badgeStyles)[number];
  left: string;
  right: string;
};

// A public image URL contains only the text and colors explicitly chosen here.
// Use the label override to avoid ambiguous adjacent separators in two-part badges.
export function shieldsImage({ label, message, style, left, right }: BadgeOptions) {
  if (
    !isText(message.trim(), 48) ||
    (label.trim() && !isText(label, 36)) ||
    !validColor(left) ||
    !validColor(right) ||
    !badgeStyles.includes(style)
  )
    return '';
  const text = encodeURIComponent(message.trim().replaceAll('_', '__').replaceAll('-', '--'))
    .replaceAll('(', '%28')
    .replaceAll(')', '%29');
  const query = new URLSearchParams({ style });
  if (label.trim()) {
    query.set('label', label.trim());
    query.set('labelColor', left.slice(1));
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
  const alt = label.replace(/[\\![\]<>*_`&]/g, '\\$&');
  return '[![' + alt + '](' + image + ')](' + link + ')';
}
