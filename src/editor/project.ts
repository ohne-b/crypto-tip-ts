import { COINS } from '../data/catalog';
import rawExamples from '../data/examples.json';
import {
  type Config,
  clamp,
  clean,
  defaults,
  isText,
  ranges,
  record,
  type Settings,
} from '../renderer/config';
import { walletKey } from './wallet';
export const templates = rawExamples.map(({ id, title, config }) => ({ id, title, config: clean(config) }));
export const samples = ['XMR', 'BTC', 'ETH', 'SOL'].map(
  (symbol) => templates.flatMap((x) => x.config.wallets).find((w) => w.symbol === symbol)!,
);
export type Draft = Config & {
  projectName: string;
  mdAddresses: boolean;
  locked: boolean;
  buttonLabel: string;
};
export type Look = { title: string; config: Partial<Settings> };
export const blank = (preset?: (typeof templates)[number]): Draft => ({
  ...(preset ?? templates[0]).config,
  wallets: [],
  projectName: preset?.title ?? 'Donation card',
  mdAddresses: false,
  locked: false,
  buttonLabel: 'Leave a tip',
});
// The renderer still accepts legacy embeds with buttonStyle="icon". Editor
// controls store the button style and label visibility separately.
function editorConfig(input: unknown) {
  const config = clean(input);
  if (config.buttonStyle === 'icon') {
    config.copyIconOnly = true;
    config.buttonStyle = 'filled';
  }
  return config;
}
export function loadDraft(input: unknown): Draft {
  const raw = record(input);
  if (!Array.isArray(raw.wallets)) throw Error('Missing wallet list.');
  const config = editorConfig({ ...raw, wallets: raw.wallets.length ? raw.wallets : samples });
  if (!raw.wallets.length) config.wallets = [];
  if (config.wallets.some((w) => w.address.includes('-not-a-wallet-')))
    throw Error('Enter your own public receiving address.');
  const pairs = config.wallets.map(walletKey);
  if (new Set(pairs).size !== pairs.length)
    throw Error('This asset and network are already in your project.');
  return {
    ...config,
    projectName: isText(raw.projectName, 50) ? raw.projectName : 'Donation card',
    mdAddresses: raw.mdAddresses === true,
    locked: raw.locked === true,
    buttonLabel: isText(raw.buttonLabel, 48) ? raw.buttonLabel : 'Leave a tip',
  };
}
// Applying a style never changes the recipient, copy, frame size or scan policy.
const keep = new Set(
  'title subtitle showTitle copy width height stackGap repeatHeading qrMode qrMargin qrEcc addressMode addressChars'.split(
    ' ',
  ),
);
export function appearance(input: Partial<Config>): Partial<Settings> {
  const config = editorConfig({ ...input, wallets: samples });
  return Object.fromEntries(
    (Object.keys(defaults) as (keyof Settings)[]).filter((k) => !keep.has(k)).map((k) => [k, config[k]]),
  );
}
export function readLooks(): Look[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem('tipcard-looks') ?? '[]');
    if (Array.isArray(data))
      return data
        .filter((item) => item && isText(item.title, 36) && item.config)
        .map(({ title, config }) => ({ title, config: appearance(config) }));
  } catch {}
  return [];
}
export function searchAssets(input: string) {
  const q = input.toLowerCase().trim(),
    terms = q.split(/\s+/);
  return COINS.map(({ symbol, name, network }, i) => {
    const [s, n, b] = [symbol, name, network].map((t) => t.toLowerCase());
    const rank = !q
      ? 0
      : s + ' ' + b === q || b + ' ' + s === q
        ? 0
        : s === q
          ? 1
          : n === q
            ? 2
            : terms.includes(s)
              ? 3
              : s.startsWith(q)
                ? 4
                : n.startsWith(q)
                  ? 5
                  : b === q
                    ? 6
                    : 7;
    return { i, rank, match: terms.every((t) => s.includes(t) || n.includes(t) || b.includes(t)) };
  })
    .filter((v) => v.match)
    .sort((a, b) => a.rank - b.rank)
    .map((v) => COINS[v.i]);
}
export function resize(doc: Draft, key: 'width' | 'height', value: number) {
  const other = key === 'width' ? 'height' : 'width',
    ratio = doc[other] / doc[key],
    val = clamp(Math.round(value), ranges[key][0], ranges[key][1]);
  if (!doc.locked) return { [key]: val };
  const peer = clamp(Math.round(ratio * val), ranges[other][0], ranges[other][1]);
  return { [other]: peer, [key]: clamp(Math.round(peer / ratio), ranges[key][0], ranges[key][1]) };
}

export function projectKey(id: string) {
  if (id === 'main') return 'tipcard-v1';
  if (templates.some((t) => t.id === id)) return 'tipcard-style-' + id;
  return 'tipcard-project-' + id;
}
export function resolveProject(params: URLSearchParams) {
  const id = params.get('project') ?? '';
  if (id === 'main' || /^p[a-z0-9]{6,32}$/.test(id) || templates.some((t) => t.id === id)) return id;
  return templates.find((t) => t.id === params.get('style'))?.id ?? 'main';
}
export function listProjects() {
  const ids = ['main', ...templates.map((t) => t.id)];
  try {
    for (const key of Object.keys(localStorage))
      if (/^tipcard-project-p[a-z0-9]{6,32}$/.test(key)) ids.push(key.slice(16));
  } catch {}
  return ids.flatMap((id) => {
    try {
      const raw = localStorage.getItem(projectKey(id));
      return raw ? [{ id, doc: loadDraft(JSON.parse(raw)) }] : [];
    } catch {
      return [];
    }
  });
}
export function createProject(draft: Draft) {
  const id = 'p' + Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('');
  localStorage.setItem(projectKey(id), JSON.stringify(loadDraft(draft)));
  return id;
}
