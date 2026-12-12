import { type CardInput, clean, esc, theme, unpack } from '../renderer/config';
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
    this.card.addEventListener('coinchange', (e) =>
      this.dispatchEvent(new CustomEvent('coinchange', { detail: (e as CustomEvent).detail })),
    );
  }
  set config(input: CardInput) {
    const c = clean(input);
    this.card.config = c;
    const { ink, bg } = theme(c, c.wallets[0]);
    this.trigger.style.background = bg;
    this.trigger.style.color = ink;
    this.trigger.disabled = false;
    this.card.parentElement!.style.width = `min(${c.width}px,92vw)`;
    this.trigger.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 20.5 3.8 12A5.4 5.4 0 0 1 12 5a5.4 5.4 0 0 1 8.2 7Z"/></svg>${esc(this.getAttribute('label') || 'Leave a tip')}`;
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
