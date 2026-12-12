<script lang="ts">
  import ArrowDown from '@lucide/svelte/icons/arrow-down';
  import ArrowUp from '@lucide/svelte/icons/arrow-up';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import { coin, shorten } from '../renderer/config';
  import type { Studio } from './studio.svelte';
  import Field from './Field.svelte';
  let { studio }: { studio: Studio } = $props();
  function move(i: number, by: number) {
    const wallets = [...studio.wallets];
    const current = studio.current;
    wallets.splice(i + by, 0, ...wallets.splice(i, 1));
    studio.change({ wallets }, '', wallets.indexOf(current));
  }
</script>

<section>
  <div class="row">
    <h2>{studio.demo ? 'Sample wallets' : 'Your wallets'}</h2>
    <small>{studio.doc.wallets.length} / 64</small>
  </div>
  <p>
    {studio.demo
      ? 'Try the preview with sample addresses. Adding your first wallet replaces all samples.'
      : 'The first wallet opens by default. Select a row to preview it.'}
  </p>
  <button class="primary wide" disabled={studio.wallets.length >= 64} onclick={() => studio.addWallet()}
    ><Plus size={17} />Add wallet</button
  >
  <div class="list">
    {#each studio.wallets as w, i}
      <div class="asset" class:current={studio.index === i}>
        <button class="assetName" aria-pressed={i === studio.index} onclick={() => studio.select(i)}>
          <span class="token">{@html coin(w)}</span>
          <span
            >{w.symbol} · {w.network}<small
              >{studio.demo ? 'Sample address' : shorten(w.address, { addressChars: 5 })}</small
            ></span
          >
        </button>
        {#if !studio.demo}
          {#if studio.wallets.length > 1}
            <button class="icon" aria-label="Move up" disabled={!i} onclick={() => move(i, -1)}
              ><ArrowUp /></button
            >
            <button
              class="icon"
              aria-label="Move down"
              disabled={i === studio.wallets.length - 1}
              onclick={() => move(i, 1)}><ArrowDown /></button
            >
          {/if}
          <button class="icon" aria-label={'Edit ' + w.symbol} onclick={() => studio.addWallet(i)}
            ><Pencil /></button
          >
        {/if}
      </div>
    {/each}
  </div>
</section>
{#if studio.wallets.length > 1}
  <section>
    <h2>Currency switcher</h2>
    <Field {studio} field="selector" label="Currency switcher" segments />
  </section>
{/if}
