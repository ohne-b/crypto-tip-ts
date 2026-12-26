import { type Config, clean, isText, record, validColor } from '../renderer/config';
import { appearance, type Look, samples, templates } from './project';

const starsKey = 'tipcard-stars';
const looksKey = 'tipcard-looks';

export function templateFile(title: string, config: Partial<Config>) {
  return JSON.stringify({ format: 'tip-ts/style-1', title, config: appearance(config) }, null, 2);
}

export function parseTemplate(input: string): Look {
  const file = record(JSON.parse(input));
  const look = file.format === 'tip-ts/style-1' && readLook(file);
  if (!look) throw Error('Choose a tip-ts template file.');
  return look;
}

// Display whatever is readable, but never replace an unreadable collection
// with an empty list. Keep the original rows for edits, including unknown data.
function rows(key: string, editing = false): unknown[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(data)) return data;
  } catch {}
  if (editing) throw Error('Could not read the template library. Your browser data was left unchanged.');
  return [];
}

function readLook(row: unknown): Look | undefined {
  try {
    const { title, config } = record(row);
    const settings = record(config);
    if (isText(title, 36) && validColor(settings.color))
      return { title: title.trim(), config: appearance(settings) };
  } catch {
    // A malformed row must not hide valid templates later in the list.
  }
}

function readLooks(data = rows(looksKey)): Look[] {
  // Titles identify both the keyed list in the editor and starred templates.
  const seen = new Set(templates.map((item) => item.title.toLowerCase()));
  return data.flatMap((row) => {
    const item = readLook(row);
    if (!item) return [];
    const key = item.title.toLowerCase();
    if (seen.has(key)) return [];
    seen.add(key);
    return [item];
  });
}

function readStars(data = rows(starsKey)) {
  return data.filter((title): title is string => isText(title, 36));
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
    const current = rows(starsKey, true);
    const next = current.includes(title) ? current.filter((x) => x !== title) : [title, ...current];
    localStorage.setItem(starsKey, JSON.stringify(next));
    this.starred = readStars(next);
  }

  save(name: string, config: Partial<Config>) {
    const title = name.trim();
    const data = rows(looksKey, true);
    const latest = readLooks(data);
    if (
      !isText(title, 36) ||
      [...latest, ...templates].some((x) => x.title.toLowerCase() === title.toLowerCase())
    )
      throw Error('Choose a unique template name.');
    const next = { title, config: appearance(config) };
    localStorage.setItem(looksKey, JSON.stringify([next, ...data]));
    this.saved = [next, ...latest];
  }

  remove(title: string) {
    const data = rows(looksKey, true);
    const index = data.findIndex((row) => readLook(row)?.title === title);
    if (index < 0) throw Error('This template is no longer saved.');
    data.splice(index, 1);
    localStorage.setItem(looksKey, JSON.stringify(data));
    this.saved = readLooks(data);
    if (readStars().includes(title)) this.star(title);
  }
}
