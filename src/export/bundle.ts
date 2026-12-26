import { zipSync } from 'fflate';
import type { Draft } from '../editor/project';
import { portable, prepareExports, singlePage, slug } from './files';

export type BundlePart = 'page' | 'embeds' | 'readme' | 'qr';

// Keep paths relative and ASCII-only. Two custom networks may produce identical slugs,
// so the project order is part of every QR filename and its matching text entry.
export async function buildBundle(state: Draft, parts: readonly BundlePart[], signal?: AbortSignal) {
  signal?.throwIfAborted();
  const outputs = prepareExports(state);
  const count = state.wallets.length;
  const filename = 'tip-' + slug(state.projectName) + '.zip';
  const files: Record<string, Uint8Array> = {};
  const encoder = new TextEncoder();
  function add(name: string, text: string) {
    files[name] = encoder.encode(text);
  }
  if (parts.includes('page') || parts.includes('embeds')) {
    const { default: runtime } = await import('virtual:widget');
    signal?.throwIfAborted();
    const card = outputs.web(0);
    if (parts.includes('page')) add('index.html', singlePage(card, runtime));
    if (parts.includes('embeds')) {
      add('embed/card.html', card.html);
      add('embed/button.html', outputs.web(0, true).html);
      add('embed/tip-ts.js', portable(card.config, runtime));
    }
  }
  // Populate the shared QR cache in short bursts before drawing a large stack.
  // Yield between bursts so a user can dismiss the export on smaller devices.
  const qr = parts.includes('qr');
  if (qr || parts.includes('readme')) {
    const list = ['Each QR code contains the address only. Show the network and any memo or tag beside it.'];
    let start = performance.now();
    for (let i = 0; i < count; i++) {
      if (performance.now() - start > 20) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        signal?.throwIfAborted();
        start = performance.now();
      }
      const code = outputs.qr(i);
      if (!qr) continue;
      const name = String(i + 1).padStart(2, '0') + '-' + code.filename;
      add('qr/' + name, code.svg);
      const { w } = code;
      list.push('', name, w.symbol + ' on ' + w.network, w.address);
      if (w.memo) list.push('Memo or tag ' + w.memo);
    }
    if (qr) add('qr/wallets.txt', list.join('\n') + '\n');
  }
  if (parts.includes('readme')) {
    const readme = outputs.readme('all');
    add('README.md', readme.markdown + '\n');
    add(readme.filename, readme.svg);
  }
  if (!Object.keys(files).length) throw Error('Choose at least one set of files.');
  return {
    filename,
    blob: new Blob([zipSync(files, { level: 1 })], { type: 'application/zip' }),
  };
}
