import { type Config, clean, isText, record, validColor } from '../renderer/config';
import { appearance, type Look, readLooks, samples, templates } from './project';

const starsKey = 'tipcard-stars';
const looksKey = 'tipcard-looks';

export function templateFile(title: string, config: Partial<Config>) {
  return JSON.stringify({ format: 'tip-ts/style-1', title, config: appearance(config) }, null, 2);
}

export function parseTemplate(input: string): Look {
  const { format, title, config } = record(JSON.parse(input));
  if (format !== 'tip-ts/style-1' || !isText(title, 36) || !validColor(record(config).color))
    throw Error('Choose a tip-ts template file.');
  return { title: title.trim(), config: appearance(record(config)) };
}

function readStars(): string[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(starsKey) ?? '[]');
    if (Array.isArray(data)) return data.filter((title) => isText(title, 36));
  } catch {}
  return [];
}

export class Library {
  saved = $state.raw(readLooks());
  starred = $state.raw(readStars());
  items = $derived([
    ...this.saved.map(({ title, config }) => ({
      title,
      id: '',
      config: clean({ ...config, wallets: samples }),
    })),
    ...templates,
  ]);

  refresh(key: string | null) {
    if (!key || key === looksKey) this.saved = readLooks();
    if (!key || key === starsKey) this.starred = readStars();
  }

  star(title: string) {
    const current = readStars();
    const next = current.includes(title) ? current.filter((x) => x !== title) : [title, ...current];
    localStorage.setItem(starsKey, JSON.stringify(next));
    this.starred = next;
  }

  save(name: string, config: Partial<Config>) {
    const title = name.trim();
    const latest = readLooks();
    if (
      !isText(title, 36) ||
      [...latest, ...templates].some((x) => x.title.toLowerCase() === title.toLowerCase())
    )
      throw Error('Choose a unique template name.');
    const next = [{ title, config: appearance(config) }, ...latest];
    localStorage.setItem(looksKey, JSON.stringify(next));
    this.saved = next;
  }

  remove(title: string) {
    const next = readLooks().filter((item) => item.title !== title);
    localStorage.setItem(looksKey, JSON.stringify(next));
    this.saved = next;
    if (readStars().includes(title)) this.star(title);
  }
}
