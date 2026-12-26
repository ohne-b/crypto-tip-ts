import { type CardInput, type Config, clean, esc, unpack } from '../renderer/config';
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
    this.root.innerHTML = `<style>${buttonStyles}</style><button aria-haspopup="dialog"></button><dialog aria-label="Tip options"><button aria-label="Close" type="button"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></svg></button></dialog>`;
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
  set config(input: CardInput) {
    const c = clean(input);
    this.card.config = c;
    this.paint(c);
    this.trigger.disabled = false;
    this.card.parentElement!.style.width = `min(${c.width}px,92vw)`;
  }
  select(index: number) {
    this.card.select(index);
  }
  attributeChangedCallback(name: string) {
    this.card.toggleAttribute('sample', this.hasAttribute('sample'));
    if (name === 'sample') return;
    const data = this.getAttribute('data-config');
    try {
      if (name === 'label' && this.card.config) this.config = this.card.config;
      else if (data) this.config = data.trim().startsWith('{') ? JSON.parse(data) : unpack(data);
      else this.trigger.disabled = true;
    } catch {
      this.trigger.textContent = 'Unavailable';
      this.trigger.disabled = true;
    }
  }
}
export function register() {
  if (!customElements.get('tip-ts')) customElements.define('tip-ts', TipCard);
  if (!customElements.get('tip-card')) customElements.define('tip-card', class extends TipCard {});
  if (!customElements.get('tip-button')) customElements.define('tip-button', TipButton);
}
