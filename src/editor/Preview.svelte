<script lang="ts">
  import CreditCard from '@lucide/svelte/icons/credit-card';
  import MousePointerClick from '@lucide/svelte/icons/mouse-pointer-click';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import QrCode from '@lucide/svelte/icons/qr-code';
  import Plus from '@lucide/svelte/icons/plus';
  import Minus from '@lucide/svelte/icons/minus';
  import Maximize from '@lucide/svelte/icons/maximize';
  import Minimize from '@lucide/svelte/icons/minimize';
  import Check from '@lucide/svelte/icons/check';
  import Scan from '@lucide/svelte/icons/scan';
  import { coin, clamp } from '../renderer/config';
  import { qrPreview } from '../renderer/scene';
  import { TipCard } from '../widget/card';
  import { TipButton } from '../widget/button';
  import type { Studio, Mode } from './studio.svelte';
  let { studio }: { studio: Studio } = $props();
  const modes = [
    ['Card', CreditCard],
    ['Button', MousePointerClick],
    ['README', BookOpen],
    ['QR code', QrCode],
  ] as const;
  let width = $state(0),
    height = $state(0);
  let zoom = $state<number | null>(null);
  let background = $state('Grid');
  let mode = $derived(studio.mode);
  let stack = $derived(studio.showStack);
  let qr = $derived(mode === 'QR code');
  let qrArt = $derived(qrPreview(studio.current, studio.config));
  let button = $derived(mode === 'Button');
  let frame = $derived(studio.frame);
  let w = $derived(qr ? 288 : frame.width);
  let h = $derived(qr ? 288 : frame.height);
  let fit = $derived(
    Math.max(
      0.05,
      Math.min((width - 36) / w, (height - 28) / (stack ? frame.cardHeight : h), qr ? 1.1 : 1.25),
    ),
  );
  let scale = $derived(zoom ?? fit);
  let host = $state<HTMLDivElement>();
  const card = new TipCard();
  const trigger = new TipButton();
  for (const element of [card, trigger])
    element.addEventListener('coinchange', (e) => studio.select((e as CustomEvent).detail.index));
  $effect(() => {
    const element = button ? trigger : card;
    if (host && host.firstChild !== element) host.replaceChildren(element);
  });
  $effect(() => {
    const active = button ? trigger : card;
    if (button && active.getAttribute('label') !== studio.doc.buttonLabel)
      active.setAttribute('label', studio.doc.buttonLabel || 'Leave a tip');
    active.toggleAttribute('sample', studio.demo);
    active.config = studio.config;
    if (!button) card.style.maxWidth = '100%';
  });
  $effect(() => {
    if (button) trigger.select(studio.index);
    else if (card.index !== studio.index) {
      card.index = studio.index;
      card.draw();
    }
  });
  function change(next: Mode) {
    studio.mode = next;
    zoom = null;
    if (next === 'QR code') studio.panel = 'QR code';
    else if (next === 'Button') studio.panel = 'Content';
  }
  function adjust(delta: number) {
    zoom = clamp(Math.round(scale * 100 + delta) / 100, 0.25, 3);
  }
</script>

<main
  class="canvas"
  class:grid={background === 'Grid'}
  class:bright={background === 'Light'}
  class:dim={background === 'Dark'}
  aria-label="Live preview"
>
  <div class="topTools">
    {#if studio.demo}<span class="mobileSample" title="Sample addresses only">Demo</span>{/if}
    <div class="modeBar toolbar">
      {#each modes as [name, Icon]}
        <button aria-pressed={mode === name} onclick={() => change(name)}><Icon size={16} />{name}</button>
      {/each}
    </div>
  </div>
  <div class="viewport" bind:clientWidth={width} bind:clientHeight={height}>
    <div class="previewInner">
      {#if mode === 'Card' || button}
        <div
          class="render"
          class:button
          style:width={button ? 'auto' : w * scale + 'px'}
          bind:this={host}
        ></div>
      {:else}
        <img
          alt={qr ? 'Address QR code' : 'README preview'}
          class="render"
          class:code={qr}
          class:inverted={qr && qrArt.inverted}
          style:width={w * scale + 'px'}
          src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qr ? qrArt.svg : frame.svg)}
        />
      {/if}
    </div>
  </div>
  <div class="recipientBar">
    <div class="tokens">
      {#each studio.wallets as wallet, i}
        <button
          title={wallet.name + ' · ' + wallet.network}
          aria-pressed={!stack && studio.index === i}
          onclick={() => {
            studio.select(i);
            studio.stacked = false;
          }}
        >
          <span class="token">{@html coin(wallet)}</span
          >{wallet.symbol}{#if studio.wallets.some((w, j) => w.symbol === wallet.symbol && i !== j)}
            · {wallet.network}{/if}
        </button>
      {/each}
      {#if mode === 'README' && studio.wallets.length > 1}<button
          aria-pressed={stack}
          onclick={() => (studio.stacked = !stack)}>Stack all</button
        >{/if}
    </div>
    <button
      class="add"
      aria-label="Add wallet"
      onclick={() => studio.addWallet()}
      disabled={studio.wallets.length >= 64}><Plus size={16} />Add wallet</button
    >
  </div>
  <footer>
    <div class="toolbar surfaces" role="group" aria-label="Preview background">
      {#each ['Grid', 'Light', 'Dark'] as bg}
        <button
          title={bg}
          aria-label={bg + ' background'}
          aria-pressed={background === bg}
          onclick={() => (background = bg)}
          ><span class={bg}
            >{#if background === bg}<Check size={12} />{/if}</span
          ></button
        >
      {/each}
    </div>
    <div class="toolbar zoom">
      {#if !button}
        <button aria-label="Zoom out" disabled={scale <= 0.25} onclick={() => adjust(-10)}
          ><Minus size={16} /></button
        >
        <button class="percent" title="Actual size" onclick={() => (zoom = 1)}
          >{Math.round(scale * 100)}%</button
        >
        <button aria-label="Zoom in" disabled={scale >= 3} onclick={() => adjust(10)}
          ><Plus size={16} /></button
        >
        <i></i><button title="Fit to view" aria-label="Fit to view" onclick={() => (zoom = null)}
          ><Scan size={16} /></button
        >
      {/if}
      <button
        aria-label={studio.focused ? 'Exit focus mode' : 'Focus mode'}
        title="Focus mode (F)"
        onclick={() => (studio.focused = !studio.focused)}
        >{#if studio.focused}<Minimize size={16} />{:else}<Maximize size={16} />{/if}</button
      >
    </div>
    <small
      >{#if studio.demo}<span class="sampleDot"></span>Sample wallets{:else if !qr && !button}{w} × {h} px{/if}</small
    >
  </footer>
</main>
