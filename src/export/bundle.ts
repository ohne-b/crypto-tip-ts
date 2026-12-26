import { Zip, ZipDeflate } from 'fflate';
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
  const chunks: BlobPart[] = [];
  const archive = new Zip((error, chunk) => {
    if (error) throw error;
    chunks.push(chunk);
  });
  let start = performance.now();

  // Share a time budget across QR generation and compression, including
  // a single stacked SVG that may be tens of megabytes on its own.
  async function checkpoint() {
    if (performance.now() - start > 16) {
      await (globalThis.scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0)));
      start = performance.now();
    }
    signal?.throwIfAborted();
  }
  const encoder = new TextEncoder();
  const buffer = new Uint8Array(128 * 1024);
  async function add(name: string, text: string) {
    const file = new ZipDeflate(name, { level: 1, mem: 5 });
    archive.add(file);
    let offset = 0;
    do {
      await checkpoint();
      // A byte buffer consumes at most that many UTF-16 units. Include
      // one extra so encodeInto can see a surrogate pair at the boundary.
      const slice = text.slice(offset, offset + buffer.length + 1);
      const { read, written } = encoder.encodeInto(slice, buffer);
      offset += read;
      file.push(buffer.subarray(0, written), offset === text.length);
    } while (offset < text.length);
  }
  if (parts.includes('page') || parts.includes('embeds')) {
    const { default: runtime } = await import('virtual:widget');
    signal?.throwIfAborted();
    const card = outputs.web(0);
    if (parts.includes('page')) await add('index.html', singlePage(card, runtime));
    if (parts.includes('embeds')) {
      await add('embed/card.html', card.html);
      await add('embed/button.html', outputs.web(0, true).html);
      await add('embed/tip-ts.js', portable(card.config, runtime));
    }
  }
  // Populate the shared QR cache before drawing a large stack.
  const qr = parts.includes('qr');
  if (qr || parts.includes('readme')) {
    const list = ['Each QR code contains the address only. Show the network and any memo or tag beside it.'];
    for (let i = 0; i < count; i++) {
      await checkpoint();
      const code = outputs.qr(i);
      if (!qr) continue;
      const name = String(i + 1).padStart(2, '0') + '-' + code.filename;
      await add('qr/' + name, code.svg);
      const { w } = code;
      list.push('', name, w.symbol + ' on ' + w.network, w.address);
      if (w.memo) list.push('Memo or tag ' + w.memo);
    }
    if (qr) await add('qr/wallets.txt', list.join('\n') + '\n');
  }
  if (parts.includes('readme')) {
    await checkpoint();
    const readme = outputs.readme('all');
    await add('README.md', readme.markdown + '\n');
    await add(readme.filename, readme.svg);
  }
  if (!chunks.length) throw Error('Choose at least one set of files.');
  archive.end();
  return { filename, blob: new Blob(chunks, { type: 'application/zip' }) };
}
