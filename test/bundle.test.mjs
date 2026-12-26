import { expect, test } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { buildBundle } from '../src/export/bundle';
import { outputData } from '../src/export/files';

const state = {
  projectName: '../CON/More tips!',
  buttonLabel: 'Tip here',
  mdAddresses: true,
  wallets: [
    { name: 'Test Coin', symbol: '../A', network: 'D 🚀', address: 'demo-public-01', memo: '00073' },
    { name: 'Test Coin', symbol: 'A', network: 'D 🚗', address: 'demo-public-02' },
  ],
};

async function unpack(parts, draft = state) {
  const { filename, blob } = await buildBundle(draft, parts);
  expect(filename).toBe('tip-con-more-tips.zip');
  expect(blob.type).toBe('application/zip');
  const bytes = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  return Object.fromEntries(Object.entries(bytes).map(([name, data]) => [name, strFromU8(data)]));
}

test('bundle contains working embeds and static files from one project', async () => {
  const files = await unpack(['page', 'embeds', 'readme', 'qr']);
  expect(files['embed/card.html']).toBe(outputData(state, 'web', 0).html);
  expect(files['embed/button.html']).toBe(outputData(state, 'button', 0).html);
  expect(files['index.html']).not.toContain('src="./tip-ts.js"');
  for (const w of state.wallets) {
    expect(files['index.html']).toContain(w.address);
    expect(files['embed/tip-ts.js']).not.toContain(w.address);
  }
  const readme = outputData(state, 'svg', 'all');
  expect(files['README.md'].trim()).toBe(readme.markdown);
  expect(files['donate.svg']).toBe(readme.svg);
  expect(files['qr/01-qr-a-d.svg']).toBe(outputData(state, 'qr', 0).svg);
  expect(files['qr/02-qr-a-d.svg']).toBe(outputData(state, 'qr', 1).svg);
  expect(files['qr/wallets.txt']).toContain('01-qr-a-d.svg\n../A on D 🚀\ndemo-public-01\nMemo or tag 00073');
  expect(files['qr/wallets.txt']).toContain('02-qr-a-d.svg\nA on D 🚗\ndemo-public-02');
  for (const path of Object.keys(files)) expect(path).toMatch(/^(?:qr\/|embed\/)?[a-z0-9-]+\.[a-z]+$/i);
});

test('bundle only includes selected groups and respects Markdown privacy settings', async () => {
  const files = await unpack(['readme'], { ...state, mdAddresses: false });
  expect(Object.keys(files)).toEqual(['README.md', 'donate.svg']);
  expect(files['README.md']).not.toContain(state.wallets[0].address);
  await expect(buildBundle(state, [])).rejects.toThrow(/Choose/);
  const sample = { ...state.wallets[0], address: 'demo-not-a-wallet-01' };
  await expect(buildBundle({ ...state, wallets: [sample] }, ['qr'])).rejects.toThrow(/address/);
});

test('every wallet in a maximum-size project gets a distinct file and a matching address entry', async () => {
  const wallets = Array.from({ length: 64 }, (_, i) => ({
    ...state.wallets[1],
    network: 'Example ' + i,
    address: 'demo-public-' + i,
  }));
  const files = await unpack(['qr'], { ...state, wallets });
  expect(Object.keys(files)).toHaveLength(65);
  for (const [i, w] of wallets.entries()) {
    const name = String(i + 1).padStart(2, '0') + '-qr-a-example-' + i + '.svg';
    expect(files['qr/' + name]).toContain('Address QR code');
    expect(files['qr/wallets.txt']).toContain(name + '\nA on ' + w.network + '\n' + w.address + '\n');
  }
});

test('closing the dialog stops a pending bundle', async () => {
  const controller = new AbortController();
  const pending = buildBundle(state, ['page'], controller.signal);
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
});

test('multi-chunk SVGs keep every byte of the rendered artwork', async () => {
  const draft = {
    ...state,
    addressMode: 'full',
    wallets: Array.from({ length: 10 }, (_, i) => ({
      ...state.wallets[1],
      network: '測試 ' + i,
      address: 'demo-public-' + i + '-aZ1234'.repeat(60),
      memo: ' 支払い 🌿 ' + i,
    })),
  };
  const expected = outputData(draft, 'svg', 'all');
  expect(expected.svg.length).toBeGreaterThan(512 * 1024);
  const files = await unpack(['readme'], draft);
  expect(files['donate.svg']).toBe(expected.svg);
  expect(files['README.md']).toBe(expected.markdown + '\n');
});
