import { test, expect } from 'vitest';
import { palette, palettes } from '../src/editor/palettes';
import { blank, samples } from '../src/editor/project';
import { clean, textContrast, theme, qrSurface } from '../src/renderer/config';

test('palettes keep text and QR ink legible across card fills without touching layout or recipients', () => {
  for (const entry of palettes) {
    const patch = palette(entry);
    for (const finish of ['solid', 'gradient', 'radial']) {
      const c = clean({ ...blank(), wallets: samples, finish, ...patch });
      const ink = textContrast(theme(c));
      expect(ink.ink, entry[0]).toBeGreaterThanOrEqual(4.5);
      expect(qrSurface(c).contrast, entry[0]).toBeGreaterThanOrEqual(4.5);
      expect(c.wallets).toEqual(samples);
      expect(c.finish).toEqual(finish);
      expect(c.width).toBe(blank().width);
    }
  }
});
