import { qrImage } from '../export/files';
import type { Config } from '../renderer/config';
import { scene } from '../renderer/scene';
import type { Mode } from './studio.svelte';

interface Artwork {
  svg: string;
  width: number;
  height: number;
  box: { x: number; y: number; size: number; modules: number };
  backdrop?: string;
}

export type ScanStatus = 'match' | 'mismatch' | 'unreadable' | 'oversize' | 'error';
export interface ScanResult {
  index: number;
  status: ScanStatus;
  size?: number;
  dense?: boolean;
}

export function scanArtwork(c: Config, index: number, mode: Mode): Artwork | null {
  const download = mode === 'QR code';
  const dialog = (mode === 'Button' || mode === 'Card') && c.qrMode === 'button';
  if (download || dialog) {
    // Match the standalone preview and the widget's full-size dialog.
    const image = qrImage(c, c.wallets[index], download ? undefined : 300);
    const previewPaper = image.inverted ? '#151619' : '#ffffff';
    const dialogPaper = c.qrOpacity < 100 && !image.inverted ? '#fafbfc' : '#191d26';
    return {
      ...image,
      backdrop: download ? previewPaper : dialogPaper,
      box: { x: 0, y: 0, size: image.width, modules: image.modules },
    };
  }
  // Each stacked card has identical QR geometry, so there is no need to
  // allocate the full stack or risk reading a neighboring wallet's code.
  const frame = scene(c, index, mode !== 'README');
  const box = frame.qrBoxes[0];
  return box ? { svg: frame.svg, width: frame.width, height: frame.height, box } : null;
}

// Bound both the source image and the much smaller decoder buffer. Rounding
// outwards keeps the original pixel grid when the QR starts on a half-pixel.
export function scanRegion({ width, height, box }: Omit<Artwork, 'svg'>) {
  const { x, y, size } = box;
  if (
    ![width, height, size].every((n) => Number.isSafeInteger(n) && n > 0) ||
    Math.max(width, height) > 4096 ||
    width * height > 4_000_000 ||
    ![x, y].every((n) => Number.isFinite(n) && n >= 0) ||
    x + size > width ||
    y + size > height
  )
    return null;
  const left = Math.floor(x);
  const top = Math.floor(y);
  const clip = { left, top, width: Math.ceil(x + size) - left, height: Math.ceil(y + size) - top };
  return Math.max(clip.width, clip.height) <= 1024 ? clip : null;
}

export async function scanWallet(config: Config, index: number, mode: Mode): Promise<ScanResult> {
  try {
    const source = scanArtwork(config, index, mode);
    if (!source) return { index, status: 'error' };
    const clip = scanRegion(source);
    if (!clip) return { index, status: 'oversize' };
    const { default: decode } = await import('jsqr');
    const url = URL.createObjectURL(new Blob([source.svg], { type: 'image/svg+xml' }));
    const canvas = document.createElement('canvas');
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      canvas.width = clip.width;
      canvas.height = clip.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return { index, status: 'error' };
      if (source.backdrop) {
        ctx.fillStyle = source.backdrop;
        ctx.fillRect(0, 0, clip.width, clip.height);
      }
      ctx.drawImage(image, -clip.left, -clip.top);
      const pixels = ctx.getImageData(0, 0, clip.width, clip.height);
      const code = decode(pixels.data, pixels.width, pixels.height, { inversionAttempts: 'attemptBoth' });
      const { size, modules } = source.box;
      return {
        index,
        size,
        dense: size - 2 * config.qrBorder < modules * 3,
        status: !code ? 'unreadable' : code.data === config.wallets[index].address ? 'match' : 'mismatch',
      };
    } finally {
      canvas.width = canvas.height = 0;
      URL.revokeObjectURL(url);
    }
  } catch {
    return { index, status: 'error' };
  }
}
