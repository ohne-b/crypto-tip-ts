import { expect, test } from 'vitest';
import { blank, loadDraft } from '../src/editor/project';
import { deployment, embedCode } from '../src/export/embed';
import { outputData } from '../src/export/files';
import { badgeMarkdown, shieldsImage } from '../src/export/shields';
import { unpack } from '../src/renderer/config';

const base = 'https://example.test/user/project/';
const wallets = [
  { symbol: 'TEST', name: 'Demo', network: 'Testing', address: 'synthetic-public-001', memo: '001' },
];
const out = outputData({ ...blank(), wallets }, 'web', 0, base);
test('hosted snippets respect the subdirectory, use the fragment and escape HTML and JSX', () => {
  expect(deployment(new URL(base + 'index.html?project=p123456#initial'))).toBe(base);
  for (const url of ['file:///app/offline.html', 'http://localhost:3000', 'https://127.0.0.1/'])
    expect(deployment(new URL(url))).toBe('');
  for (const format of ['HTML', 'React']) {
    const code = embedCode(out, base, format, 'Tip button', '</button><script>void 0</script>{bad}');
    expect(code).not.toMatch(/<script|synthetic-public/);
    const data = code.split(base + 'embed.html#')[1].split('"')[0];
    expect(unpack(data).wallets).toEqual(wallets);
    expect(embedCode(out, 'data:invalid', format, 'Card', '')).toBe('');
  }
});

test('one-line badge separates public label, message and style from all wallet data', () => {
  const options = {
    label: 'tip-ts & co',
    message: 'Buy (a) coffee_now-today',
    style: 'flat-square',
    left: '#112233',
    right: '#FEFEFE',
  };
  const image = shieldsImage(options);
  expect(image).toBe(
    'https://img.shields.io/badge/Buy%20%28a%29%20coffee__now--today-FEFEFE?style=flat-square&label=tip-ts+%26+co&labelColor=112233',
  );
  expect(badgeMarkdown(options, out.link)).toContain('](' + image + ')](' + out.link + ')');
  expect(badgeMarkdown({ ...options, message: '[odd](!)' }, out.link)).toContain('\\[odd\\]');
  expect(badgeMarkdown({ ...options, message: '~~thanks~~' }, out.link)).toContain('\\~\\~thanks\\~\\~');
  expect(badgeMarkdown(options, 'https://example.test/tips&copy;here/')).toContain(
    '](https://example.test/tips&amp;copy;here/)',
  );
  expect(badgeMarkdown({ ...options, message: ' ' }, out.link)).toBe('');
  expect(badgeMarkdown(options, '')).toBe('');
});

test('drafts store only recognized badge design settings and never pass them into the card', () => {
  const options = {
    label: 'Fund',
    message: 'A new release',
    style: 'plastic',
    left: '#333333',
    right: '#FFCA45',
    logo: 'bitcoin',
  };
  const draft = loadDraft({ wallets, readmeBadge: { ...options, extra: 'ignored' } });
  expect(draft.readmeBadge).toEqual(options);
  expect(shieldsImage(options)).toContain('&logo=bitcoin&logoColor=ffffff');
  expect(shieldsImage({ ...options, label: '' })).toContain('&logo=bitcoin&logoColor=13151b');
  for (const field of [
    { logo: 'constructor' },
    { style: 'unknown' },
    { right: 'bad' },
    { message: 42 },
    { logo: ['bitcoin'] },
  ]) {
    expect(loadDraft({ wallets, readmeBadge: { ...options, ...field } }).readmeBadge).toBeNull();
  }
  const web = outputData(draft, 'web', 0, base);
  expect(web.markup).not.toContain(options.message);
  expect(web.link).toBe(outputData({ ...draft, readmeBadge: null }, 'web', 0, base).link);
});
