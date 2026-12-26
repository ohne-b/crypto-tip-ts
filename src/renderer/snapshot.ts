import { unzlibSync, zlibSync } from 'fflate';

// Existing unprefixed snapshots are URL-safe base64 of UTF-8 JSON. Keep pack()
// and that wire format available to users of the public widget API.
const maxLength = 350_000;
const maxBytes = (maxLength * 3) / 4;
const prefix = 'z1.';

function base64(bytes: Uint8Array) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll('/', '_').replaceAll('+', '-').replace(/=+$/, '');
}
export function pack(obj: unknown) {
  return base64(new TextEncoder().encode(JSON.stringify(obj)));
}

export function linkSnapshot(obj: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if (bytes.length > maxBytes) throw Error('Card data is too large to share.');
  const compressed = zlibSync(bytes, { level: 6 });
  if (compressed.length + prefix.length >= bytes.length) return base64(bytes);
  return prefix + base64(compressed);
}

function inflate(data: Uint8Array) {
  // A fixed buffer caps allocations even for links supplied by strangers.
  const bytes = unzlibSync(data, { out: new Uint8Array(maxBytes + 1) });
  if (bytes.length > maxBytes) throw Error('Card data is too large.');
  // fflate skips the zlib Adler-32 trailer. Validate it so a damaged link
  // cannot quietly display a different address or memo.
  let a = 1,
    b = 0;
  for (const byte of bytes) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  if (new DataView(data.buffer, data.byteOffset).getUint32(data.length - 4) !== b * 65536 + a)
    throw Error('Damaged card data.');
  return bytes;
}

export function readSnapshot(data: string): unknown {
  if (!data || data.length > maxLength) throw Error('Invalid card data.');
  const compressed = data.startsWith(prefix);
  const payload = compressed ? data.slice(prefix.length) : data;
  if (!/^[a-zA-Z0-9_-]+$/.test(payload)) throw Error('Invalid card data.');
  const bytes = Uint8Array.from(atob(payload.replaceAll('_', '/').replaceAll('-', '+')), (c) =>
    c.charCodeAt(0),
  );
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(compressed ? inflate(bytes) : bytes));
}
