import { isText, record } from '../renderer/config';
import { type Draft, loadDraft } from './project';

export const pointLimit = 10;
export interface RestorePoint {
  name: string;
  savedAt: number;
  doc: Draft;
}

export interface Versions {
  key: string;
  revision: string | null;
  points: RestorePoint[];
}

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    throw Error('Browser storage is unavailable. Save a JSON backup instead.');
  }
}

// Only explicit saves write this key. An unreadable or newer format must never
// be mistaken for an empty list that the next save can safely replace.
export function readVersions(projectId: string): Versions {
  const key = 'tipcard-versions-' + projectId;
  const revision = read(key);
  if (revision === null) return { key, revision, points: [] };
  try {
    const data = record(JSON.parse(revision));
    if (data.version !== 1 || !Array.isArray(data.points) || data.points.length > pointLimit) throw Error();
    const seen = new Set<string>();
    const points = data.points.map((raw: unknown) => {
      const { name, savedAt, doc } = record(raw);
      if (
        !isText(name, 50) ||
        name !== name.trim() ||
        seen.has(name.toLowerCase()) ||
        typeof savedAt !== 'number' ||
        !Number.isSafeInteger(savedAt) ||
        !Number.isFinite(new Date(savedAt).getTime())
      )
        throw Error();
      seen.add(name.toLowerCase());
      return { name, savedAt, doc: loadDraft(doc) };
    });
    return { key, revision, points };
  } catch {
    throw Error('Could not read the restore points. The originals are still in browser storage.');
  }
}

export function checkVersions(state: Versions) {
  if (read(state.key) !== state.revision)
    throw Error('Restore points changed in another tab. Reopen Restore points to refresh the list.');
}

async function write(state: Versions, points: RestorePoint[]): Promise<Versions> {
  const revision = points.length ? JSON.stringify({ version: 1, points }) : null;
  async function commit() {
    checkVersions(state);
    try {
      if (revision === null) localStorage.removeItem(state.key);
      else localStorage.setItem(state.key, revision);
    } catch {
      throw Error('Could not update restore points. Check browser storage or save a JSON backup.');
    }
    return { key: state.key, revision, points };
  }
  // Serialize the revision check and write across tabs on supporting hosts.
  return globalThis.navigator?.locks ? navigator.locks.request(state.key, commit) : commit();
}

export async function saveVersion(state: Versions, label: string, doc: Draft) {
  const name = label.trim();
  if (!isText(name, 50)) throw Error('Give the restore point a name of up to 50 characters.');
  if (state.points.some((point) => point.name.toLowerCase() === name.toLowerCase()))
    throw Error('Choose a different name. A restore point already uses this one.');
  if (state.points.length >= pointLimit) throw Error('Remove a restore point to make room for a new one.');
  const point = { name, savedAt: Date.now(), doc: loadDraft(doc) };
  return write(state, [point, ...state.points]);
}

export async function removeVersion(state: Versions, point: RestorePoint) {
  if (!state.points.includes(point)) throw Error('Choose a restore point from this project.');
  return write(
    state,
    state.points.filter((p) => p !== point),
  );
}
