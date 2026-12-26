import { type Config, foreground, theme, validColor } from './config';

const icons = {
  heart: 'M12 20.5 3.8 12A5.4 5.4 0 0 1 12 5a5.4 5.4 0 0 1 8.2 7Z',
  coin: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v12m3-10h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9',
  wallet:
    'M4 7h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V7a3 3 0 0 1 2.5-3L17 2v5m4 5h-5a2 2 0 0 0 0 4h5',
  none: '',
};
const sizes = {
  small: { fontSize: '14px', iconSize: '16px', padding: '9px 15px', gap: '7px' },
  medium: { fontSize: '16px', iconSize: '20px', padding: '14px 22px', gap: '10px' },
  large: { fontSize: '19px', iconSize: '24px', padding: '18px 28px', gap: '12px' },
};
const corners = { pill: '99px', rounded: '12px', square: '2px' };

// Keep the outer website button independent from the copy control on the card.
export function triggerStyle(c: Config, index = 0) {
  const { ink, bg } = theme(c, c.wallets[index] ?? c.wallets[0]);
  const custom = validColor(c.triggerColor);
  return {
    ...sizes[c.triggerSize],
    path: icons[c.triggerIcon],
    borderRadius: corners[c.triggerShape],
    color: custom ? foreground(c.triggerColor) : ink,
    background: custom ? c.triggerColor : bg,
  };
}
