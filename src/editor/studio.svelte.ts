import { clamp } from '../renderer/config';
import { scene } from '../renderer/scene';
import { Library } from './library.svelte';
import {
  appearance,
  blank,
  type Draft,
  loadDraft,
  projectKey,
  resolveProject,
  samples,
  templates,
} from './project';
export type Mode = 'Card' | 'Button' | 'README' | 'QR code';
export type ExportTarget = 'Website' | 'React' | 'README' | 'Hosted badge' | 'QR code' | 'Link' | 'Bundle';
export type Panel = 'Design' | 'Content' | 'QR code' | 'Wallets';
export type ModalName = 'gallery' | 'projects' | 'wallet' | 'export' | 'search' | 'style';
interface Snapshot {
  doc: Draft;
  index: number;
}
export class Studio {
  readonly library = new Library();
  readonly id: string;
  readonly key: string;
  readonly sampleWallets: typeof samples = samples;
  doc = $state.raw<Draft>(blank());
  index = $state(0);
  demo = $derived(!this.doc.wallets.length);
  wallets = $derived(this.demo ? this.sampleWallets : this.doc.wallets);
  current = $derived(this.wallets[this.index]);
  config = $derived({ ...this.doc, wallets: this.wallets });
  activeLook = $derived.by(() => {
    const look = appearance(this.doc);
    const keys = Object.keys(look) as (keyof typeof look)[];
    return this.library.items.find((item) => keys.every((key) => look[key] === item.config[key]))?.title;
  });
  panel = $state<Panel>('Design');
  mode = $state<Mode>('Card');
  stacked = $state(false);
  showStack = $derived(this.mode === 'README' && this.stacked && this.wallets.length > 1);
  frame = $derived(scene(this.config, this.index, this.mode === 'Card', this.showStack));
  modal = $state<ModalName | null>(null);
  editing = $state<number | null>(null);
  resumeExport = false;
  exportTarget?: ExportTarget;
  focused = $state(false);
  problem = $state('');
  saved = $state(false);
  toast = $state('');
  private timer?: ReturnType<typeof setTimeout>;
  private version: string | null = null;
  private previous = $state.raw<Snapshot[]>([]);
  private future = $state.raw<Snapshot[]>([]);
  private group: string | symbol = '';
  private edited = 0;
  canUndo = $derived(this.previous.length > 0);
  canRedo = $derived(this.future.length > 0);

  constructor(params: URLSearchParams) {
    this.id = resolveProject(params);
    this.key = projectKey(this.id);
    const preset = templates.find((t) => t.id === this.id);
    this.sampleWallets = preset?.config.wallets ?? samples;
    this.doc = blank(preset);
    try {
      this.version = localStorage.getItem(this.key);
      if (this.version !== null) {
        this.doc = loadDraft(JSON.parse(this.version));
        this.saved = true;
      }
    } catch {
      this.problem =
        this.version !== null
          ? 'Draft unreadable. Duplicate to keep the original.'
          : 'Storage unavailable. Save a JSON backup.';
    }
    this.index = Math.max(
      0,
      this.wallets.findIndex((w) => w.symbol === params.get('coin')),
    );
    if (params.has('gallery')) this.modal = 'gallery';
  }
  notify(message: string) {
    clearTimeout(this.timer);
    this.toast = message;
    this.timer = setTimeout(() => {
      this.toast = '';
    }, 2800);
  }
  conflict(value: string | null) {
    if (value !== this.version) this.problem = 'Changed in another tab. Duplicate to keep your edits.';
  }
  private save() {
    if (this.problem) return;
    try {
      this.conflict(localStorage.getItem(this.key));
      if (this.problem) return;
      const value = JSON.stringify(this.doc);
      localStorage.setItem(this.key, value);
      this.version = value;
      this.saved = true;
    } catch {
      this.problem = 'Could not save. Download a JSON backup.';
    }
  }
  private snapshot() {
    return { doc: this.doc, index: this.index };
  }
  select(index: number) {
    this.index = clamp(index, 0, this.wallets.length - 1);
    this.group = '';
  }
  change(patch: Partial<Draft>, group: string | symbol = '', index = this.index) {
    if (!(Object.keys(patch) as (keyof Draft)[]).some((k) => patch[k] !== this.doc[k])) return false;
    // Text edits expire after a pause. A pointer gesture has its own identity
    // and stays a single undo step until the pointer is released.
    if (!group || group !== this.group || (typeof group === 'string' && Date.now() - this.edited > 1200))
      this.previous = [...this.previous.slice(-79), this.snapshot()];
    this.future = [];
    this.doc = { ...this.doc, ...patch };
    this.select(index);
    this.group = group;
    this.edited = Date.now();
    this.save();
    return true;
  }
  restore(undo = true) {
    const from = undo ? 'previous' : 'future';
    const to = undo ? 'future' : 'previous';
    const last = this[from].at(-1);
    if (!last) return false;
    this[to] = [...this[to], this.snapshot()];
    this[from] = this[from].slice(0, -1);
    this.doc = last.doc;
    this.select(last.index);
    this.save();
    return true;
  }
  applyLook(item: (typeof this.library.items)[number]) {
    this.change(appearance(item.config));
    this.modal = null;
    if (this.mode === 'QR code') this.mode = 'Card';
  }
  addWallet(index: number | null = null, resume = false) {
    this.editing = index;
    this.resumeExport = resume;
    this.modal = 'wallet';
  }
  export(target?: ExportTarget) {
    this.exportTarget = target;
    if (this.demo) this.addWallet(null, true);
    else this.modal = 'export';
  }
}
