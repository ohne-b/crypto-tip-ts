import glyph from '../../assets/copy-tick.svg?raw';

// One animation sheet per shadow root. Standalone SVG playback uses :root.
const style = /<style>([\s\S]*?)<\/style>/;
export const tickCSS = glyph.match(style)?.[1].replaceAll(':is(:root, [data-copied])', '[data-copied]') ?? '';
// Card and dialog controls supply their own icon sizes.
export const tickShape = glyph
  .replace(style, '')
  .replace('width="24" height="24"', '')
  .replace(/\s+/g, ' ')
  .trim();
