import { expect, test } from 'vitest';
import { badgeLabel, tipBadge } from '../src/export/badge';
import { linkedBadge } from '../src/export/shields';
import { clean } from '../src/renderer/config';
import { triggerStyle } from '../src/renderer/trigger';

const config = clean({
  wallets: [{ symbol: 'TEST', name: 'Test', address: 'synthetic-public-001', network: 'Testnet' }],
});

test('saved badges use the button artwork without embedding recipient data', () => {
  const normal = tipBadge(config, 'Support');
  expect(normal).toContain('height="36"');
  expect(normal).toContain(triggerStyle(config).path);
  for (const triggerIcon of ['heart', 'coin', 'wallet', 'none']) {
    const custom = {
      ...config,
      triggerIcon,
      triggerShape: 'square',
      triggerColor: '#112233',
      triggerSize: 'small',
    };
    const art = tipBadge(custom, 'Buy <tea>');
    expect(art).toContain('height="30"');
    expect(art).toContain('rx="2" fill="#112233"');
    expect(art).toContain('aria-label="Buy &lt;tea&gt;"');
    expect(art).not.toContain(config.wallets[0].address);
    if (triggerIcon === 'none') expect(art).not.toContain('stroke=');
    else expect(art).toContain(triggerStyle(custom).path);
  }
  expect(tipBadge({ ...config, finish: 'radial' }, 'Support')).toContain('<radialGradient');
});

test('local Markdown uses escaped alt text that matches the saved label', () => {
  const title = badgeLabel(' Buy [tea] ');
  const markdown = linkedBadge(title, './tip-badge.svg', 'https://example.test/tips/');
  expect(markdown).toBe('[![Buy \\[tea\\]](./tip-badge.svg)](https://example.test/tips/)');
  expect(badgeLabel(' ')).toBe('Leave a tip');
  expect(linkedBadge(title, './tip-badge.svg', '')).toBe('');
});
