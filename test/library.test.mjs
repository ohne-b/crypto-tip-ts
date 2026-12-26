import { afterEach, expect, test, vi } from 'vitest';
import { Library, parseTemplate, templateFile } from '../src/editor/library.svelte';
import { blank, samples, templates } from '../src/editor/project';
import { Studio } from '../src/editor/studio.svelte';

afterEach(() => vi.unstubAllGlobals());

test('starred and personal templates stay in sync and contain appearance only', () => {
  const values = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  });
  const a = new Library();
  const b = new Library();
  const draft = { ...blank(), wallets: samples, title: 'Private text', titleColor: '#112233' };
  const raw = templateFile('Custom', draft);
  expect(raw).not.toMatch(/Private text|wallets|not-a-wallet|projectName|buttonLabel/);
  const look = parseTemplate(raw);
  expect(look.config.titleColor).toBe('#112233');
  expect(() => parseTemplate(JSON.stringify(draft))).toThrow();
  a.save(look.title, look.config);
  b.save('Custom 2', draft);
  expect(() => a.save('  custom 2', draft)).toThrow();
  expect(values.get('tipcard-looks')).not.toMatch(/Private text|wallets|not-a-wallet/);
  a.star('Custom');
  b.star('Amber');
  a.refresh(null);
  expect(a.starred).toEqual(['Amber', 'Custom']);
  expect(a.items).toHaveLength(templates.length + 2);
  b.remove('Custom');
  a.refresh(null);
  expect(a.starred).toEqual(['Amber']);
  expect(a.saved.map((item) => item.title)).toEqual(['Custom 2']);
});

test('applying a template preserves content and address data in one undo step', () => {
  const studio = new Studio(new URLSearchParams());
  studio.change({ title: 'Mine', wallets: [{ ...samples[0], address: 'synthetic-recipient-123' }] });
  const initial = studio.doc;
  studio.applyLook(templates[1]);
  expect(studio.activeLook).toBe(templates[1].title);
  expect(studio.doc.title).toBe('Mine');
  expect(studio.doc.wallets).toEqual(initial.wallets);
  studio.restore();
  expect(studio.doc).toEqual(initial);
});

test('legacy icon buttons migrate when applying a saved appearance', () => {
  const old = { title: 'Old look', config: { color: '#628918', wave: true, buttonStyle: 'icon' } };
  vi.stubGlobal('localStorage', {
    getItem: (key) => (key === 'tipcard-looks' ? JSON.stringify([old]) : null),
    setItem() {},
  });
  const studio = new Studio(new URLSearchParams());
  studio.applyLook(studio.library.items[0]);
  expect(studio.doc).toMatchObject({
    color: '#628918',
    copyIconOnly: true,
    buttonStyle: 'filled',
    showPattern: true,
    pattern: 'wave',
  });
  expect(studio.activeLook).toBe('Old look');
});

test('mixed library rows keep unique, valid designs and preserve hidden data across edits', () => {
  const values = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  });
  const stored = [
    null,
    'invalid',
    { title: 'Broken', config: true },
    { title: 'Broken', config: [] },
    { title: 'Bad color', config: { color: 'red' } },
    { title: 'Spare', config: {} },
    { title: ' Amber ', config: { color: '#13579A' } },
    { title: ' First ', config: { color: '#315678', wave: true } },
    { title: 'First', config: { color: '#987654' } },
    { title: 'first', config: { color: '#FDEBFA' } },
    { title: 'Spare', config: { color: '#ba2d37', unexpected: 'legacy' } },
  ];
  values.set('tipcard-looks', JSON.stringify(stored));
  values.set('tipcard-stars', JSON.stringify([null, 'First', 23]));
  const library = new Library();
  expect(library.saved.map((item) => [item.title, item.config.color])).toEqual([
    ['First', '#315678'],
    ['Spare', '#BA2D37'],
  ]);
  expect(library.items).toHaveLength(templates.length + 2);
  expect(library.starred).toEqual(['First']);
  expect(library.saved[0].config.showPattern).toBe(true);
  library.save('Fresh', blank());
  expect(JSON.parse(values.get('tipcard-looks')).slice(1)).toEqual(stored);
  library.remove('Spare');
  expect(JSON.parse(values.get('tipcard-looks')).slice(1)).toEqual(stored.slice(0, -1));
  library.star('Fresh');
  expect(JSON.parse(values.get('tipcard-stars'))).toEqual(['Fresh', null, 'First', 23]);
  library.refresh(null);
  expect(library.saved.map((item) => item.title)).toEqual(['Fresh', 'First']);
});

test('unreadable collections are never overwritten by a subsequent change', () => {
  const values = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  });
  for (const raw of ['[{', 'null', '{"version":2,"items":[]}']) {
    values.set('tipcard-looks', raw);
    values.set('tipcard-stars', raw);
    const library = new Library();
    expect(library.items).toHaveLength(templates.length);
    expect(() => library.save('Fresh', blank())).toThrow(/left unchanged/);
    expect(() => library.remove('Other')).toThrow(/left unchanged/);
    expect(() => library.star('Amber')).toThrow(/left unchanged/);
    expect(values.get('tipcard-looks')).toBe(raw);
    expect(values.get('tipcard-stars')).toBe(raw);
  }
});
