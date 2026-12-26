import {
  type CardInput,
  type Config,
  clean,
  clipboard,
  coin,
  esc,
  icon,
  theme,
  unpack,
} from '../renderer/config';
import { qrPreview, scene } from '../renderer/scene';
import { linkSnapshot } from '../renderer/snapshot';
import { tickCSS, tickShape } from '../renderer/tick';
import sheet from './card.css?raw';

const css = sheet + tickCSS;
export class TipCard extends HTMLElement {
  declare readonly shadowRoot: ShadowRoot;
  index = 0;
  private _config: Config | null = null;
  frame?: ReturnType<typeof scene>;
  static get observedAttributes() {
    return ['data-config'];
  }
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.addEventListener('click', (e) => this.handle(e));
  }
  attributeChangedCallback(_: string, previous: string | null, value: string) {
    if (value === previous) return;
    try {
      this.config = value?.trim().startsWith('{') ? JSON.parse(value) : unpack(value);
    } catch {
      this.clear();
    }
  }
  clear() {
    this.shadowRoot.textContent = 'This donation card could not be loaded.';
    this._config = null;
    this.frame = undefined;
    this.index = 0;
  }
  set config(obj: CardInput) {
    try {
      const c = clean(obj);
      if (this.index >= c.wallets.length) this.index = 0;
      this._config = c;
      this.draw();
    } catch (error) {
      this.clear();
      throw error;
    }
  }
  get config(): Config | null {
    return this._config ? structuredClone(this._config) : null;
  }
  get current() {
    return this._config!.wallets[this.index];
  }
  get dialog() {
    return this.shadowRoot.querySelector('dialog')!;
  }
  select(index: number) {
    if (!this._config?.wallets[index]) return;
    if (index === this.index) return;
    this.index = index;
    this.draw();
    const active = this.shadowRoot.querySelector<HTMLElement>('[aria-pressed="true"],[data-act="choose"]');
    active?.focus({ preventScroll: true });

    this.dispatchEvent(new CustomEvent('coinchange', { detail: { index } }));
  }

  draw() {
    const c = this._config!,
      frame = scene(c, this.index, true);
    this.frame = frame;
    this.style.setProperty('--tipcard-width', frame.width + 'px');
    this.style.setProperty('--tipcard-ink', theme(c, this.current).ink);
    const buttons = frame.zones
      .map((z) => {
        const xy = `left:${(100 * z.x) / frame.width}%;top:${(100 * z.y) / frame.height}%;width:${(100 * z.width) / frame.width}%;height:${(100 * z.height) / frame.height}%`;
        // SVG units scale with the card. Use independent radii for wide or tall buttons.
        const rx = Math.min(50, (100 * z.radius) / z.width);
        const ry = Math.min(50, (100 * z.radius) / z.height);
        const paint = `border-radius:${rx}% / ${ry}%;--tc-tint:${z.tint}`;
        const attrs =
          z.action === 'select'
            ? `aria-pressed="${z.i === this.index}" data-i="${z.i}"`
            : ['qr', 'choose'].includes(z.action)
              ? 'aria-haspopup="dialog"'
              : '';
        return `<button type="button" class="zone${z.ring ? ' ring' : ''}" data-act="${z.action}" ${attrs} aria-label="${esc(z.label)}" style="${xy};${paint}"></button>`;
      })
      .join('');
    this.shadowRoot.innerHTML = `<style>${css}</style><article class="face" aria-label="Donation card">${frame.svg}${buttons}<span class="sr-only" role="status" aria-atomic="true"></span></article><dialog aria-labelledby="tc-head"></dialog>`;
    this.dialog.addEventListener('click', (e) => {
      if (e.target === this.dialog) {
        const r = this.dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          this.dialog.close();
      }
    });
  }
  open(title: string, body: string) {
    this.dialog.innerHTML = `<div class="head"><span id="tc-head">${esc(title)}</span><button class="x" aria-label="Close" data-act="close">${icon('close')}</button></div>${body}`;
    this.dialog.showModal();
  }
  choose() {
    const wallets = this._config!.wallets;
    this.open(
      'Choose currency',
      `${wallets.length > 5 ? '<input type="search" class="search" aria-label="Search coins or networks" placeholder="Search coins or networks" autofocus>' : ''}<div class="list"></div>`,
    );
    const fill = (query = '') => {
      this.dialog.querySelector('.list')!.innerHTML =
        wallets
          .map((w, i) =>
            query
              .trim()
              .toLowerCase()
              .split(/\s+/)
              .every((term) => [w.name, w.network, w.symbol].join(' ').toLowerCase().includes(term))
              ? `<button class="row" data-act="select" data-i="${i}" aria-current="${i === this.index}"><span class="logo" aria-hidden="true">${coin(w)}</span><span>${esc(w.name)}<small>${esc(w.symbol)} · ${esc(w.network)}</small></span>${this.index === i ? icon('check') : ''}</button>`
              : '',
          )
          .join('') || '<p>No matching currency</p>';
    };
    fill();
    this.dialog
      .querySelector<HTMLInputElement>('.search')
      ?.addEventListener('input', (e) => fill((e.currentTarget as HTMLInputElement).value));
  }
  details(qr: boolean) {
    const w = this.current;
    const art = qr ? qrPreview(w, this._config!, this.frame) : null;
    const config = this._config!;
    const expand =
      art && this.hasAttribute('embedded')
        ? `<a class="expand" href="./#give=${linkSnapshot({ ...config, wallets: [w, ...config.wallets.filter((item) => item !== w)] })}" target="_blank" rel="noopener noreferrer">Open full card ↗</a>`
        : '';
    this.open(
      w.name,
      `<div class="minirow">${esc(w.symbol)} · ${esc(w.network)}</div>${expand}${art ? `<div class="code${art.opacity < 100 && !art.inverted ? ' light' : ''}">${art.svg}</div>` : ''}
  ${this.hasAttribute('sample') ? '<div class="warn">Sample address. Do not send funds.</div>' : ''}
  <div class="full" dir="ltr" data-value="copy">${esc(w.address)}</div>
  ${w.memo ? `<div class="warn">Include the memo or tag separately.</div><div class="full" dir="ltr" data-value="memo">${esc(w.memo)}</div><button class="memo" data-act="memo">Copy memo or tag ${tickShape.replace('<svg ', '<svg width="17" height="17" ')}</button>` : ''}
  <button class="copyfull" data-act="copy">${tickShape.replace('<svg ', '<svg width="20" height="20" ')}${esc(this._config!.copy)}</button><span class="sr-only" role="status" aria-atomic="true"></span><div class="warn" role="alert"></div>`,
    );
  }
  async handle(event: Event) {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('button[data-act]');
    if (!button) return;
    const action = button.dataset.act;
    if (action === 'select') {
      this.dialog.close();
      this.select(Number(button.dataset.i));
      return;
    }
    if (action === 'choose') return this.choose();
    if (action === 'close') return this.dialog.close();
    if (action === 'qr') return this.details(true);
    if (action !== 'copy' && action !== 'memo') return;
    if (button.dataset.busy) return;
    const target = button.closest('article, dialog')!;
    const tick = target.querySelector(`[data-feedback="${action}"]`) || button.querySelector('.copy-tick');
    const status = target.querySelector('[role=status]')!;
    const error = target.querySelector('[role=alert]');
    if (error) error.textContent = '';
    status.textContent = '';
    button.dataset.busy = 'true';
    const value = action === 'copy' ? this.current.address : this.current.memo!;
    const ok = await clipboard(value, this.dialog);
    delete button.dataset.busy;
    if (!button.isConnected) return;
    if (!ok) {
      if (!this.dialog.open) this.details(false);
      const field = this.dialog.querySelector<HTMLElement>(`[data-value="${action}"]`)!;
      field.scrollIntoView({ block: 'nearest' });
      window.getSelection()?.selectAllChildren(field);
      this.dialog.querySelector('[role=alert]')!.textContent =
        'Clipboard unavailable. Select and copy the text manually.';
      return;
    }
    // Announce success without changing button dimensions or adding visible text.
    status.textContent = action === 'copy' ? 'Address copied' : 'Memo copied';
    if (tick) {
      // A fresh glyph replays the supplied animation on repeated successful clicks.
      const fresh = tick.cloneNode(true) as Element;
      fresh.setAttribute('data-copied', '');
      tick.replaceWith(fresh);
      const done = () => fresh.removeAttribute('data-copied');
      fresh.querySelector('rect')?.addEventListener('animationend', done, { once: true });
      setTimeout(done, 2000);
    }
  }
}
