import { type CardInput, type Config, esc, unpack } from '../renderer/config';
import { triggerStyle } from '../renderer/trigger';
import buttonStyles from './button.css?raw';
import { TipCard } from './card';

/** A small trigger for nav bars, article footers and mobile layouts. */
export class TipButton extends HTMLElement {
  static observedAttributes = ['data-config', 'label', 'sample'];
  private root = this.attachShadow({ mode: 'open' });
  private card = new TipCard();
  private trigger: HTMLButtonElement;
  constructor() {
    super();
    this.root.innerHTML = `<style>${buttonStyles}</style><button aria-haspopup="dialog" type="button" disabled>Unavailable</button><dialog aria-label="Tip options"><button aria-label="Close" type="button"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg></button></dialog>`;
    this.trigger = this.root.querySelector('button')!;
    const dialog = this.root.querySelector('dialog')!;
    dialog.append(this.card);
    this.trigger.onclick = () => dialog.showModal();
    dialog.querySelector('button')!.onclick = () => dialog.close();
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close();
    };
    this.card.addEventListener('coinchange', (e) => {
      const config = this.card.config;
      if (config) this.paint(config);
      this.dispatchEvent(new CustomEvent('coinchange', { detail: (e as CustomEvent).detail }));
    });
  }
  private paint(c: Config) {
    const { path, iconSize, ...style } = triggerStyle(c, this.card.index);
    Object.assign(this.trigger.style, style);
    const icon = path
      ? `<svg width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`
      : '';
    this.trigger.innerHTML = icon + esc(this.getAttribute('label') || 'Leave a tip');
  }
  private disable() {
    this.card.clear();
    this.root.querySelector('dialog')!.close();
    this.trigger.textContent = 'Unavailable';
    this.trigger.disabled = true;
  }
  set config(input: CardInput) {
    try {
      this.card.config = input;
      const c = this.card.config!;
      this.paint(c);
      this.trigger.disabled = false;
      this.card.parentElement!.style.width = `min(${c.width}px,92vw)`;
    } catch (error) {
      this.disable();
      throw error;
    }
  }
  select(index: number) {
    this.card.select(index);
  }
  attributeChangedCallback(name: string) {
    if (name === 'sample') {
      this.card.toggleAttribute('sample', this.hasAttribute('sample'));
      return;
    }
    if (name === 'label') {
      const c = this.card.config;
      if (c) this.paint(c);
      return;
    }
    const data = this.getAttribute('data-config');
    if (!data) return this.disable();
    try {
      this.config = data.trim().startsWith('{') ? JSON.parse(data) : unpack(data);
    } catch {
      this.disable();
    }
  }
}
export function register() {
  if (!customElements.get('tip-ts')) customElements.define('tip-ts', TipCard);
  if (!customElements.get('tip-card')) customElements.define('tip-card', class extends TipCard {});
  if (!customElements.get('tip-button')) customElements.define('tip-button', TipButton);
}
