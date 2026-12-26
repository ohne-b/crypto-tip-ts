<script lang="ts">
  import ArrowDown from '@lucide/svelte/icons/arrow-down';
  import ArrowUp from '@lucide/svelte/icons/arrow-up';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import Search from '@lucide/svelte/icons/search';
  import Pin from '@lucide/svelte/icons/pin';
  import { tick } from 'svelte';
  import { coin } from '../renderer/config';
  import type { Studio } from './studio.svelte';
  import { walletKey } from './wallet';
  import Field from './Field.svelte';

  let { studio }: { studio: Studio } = $props();
  let query = $state('');
  let filter = $derived(studio.demo ? '' : query.trim().toLowerCase());
  let entries = $derived(
    studio.wallets
      .map((wallet, i) => ({ wallet, i }))
      .filter(
        ({ wallet }) =>
          !filter ||
          [wallet.symbol, wallet.name, wallet.network, wallet.address].some((value) =>
            value.toLowerCase().includes(filter),
          ),
      ),
  );

  async function preview(index: number, control: HTMLButtonElement) {
    studio.select(index);
    studio.stacked = false;
    await tick();
    control.closest('li')?.scrollIntoView({ block: 'nearest' });
  }
  async function move(from: number, to: number, control: HTMLButtonElement) {
    const row = control.closest('li');
    const wallets = [...studio.doc.wallets];
    const [item] = wallets.splice(from, 1);
    wallets.splice(to, 0, item);
    studio.change({ wallets }, '', wallets.indexOf(studio.current));
    query = '';
    studio.notify(
      `${item.symbol} · ${item.network} ` + (to === 0 ? 'opens first' : `moved to position ${to + 1}`),
    );
    await tick();
    const target = control.isConnected && !control.disabled ? control : row?.querySelector('button');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest' });
  }
</script>

<section>
  <div class="row">
    <h2>{studio.demo ? 'Sample wallets' : 'Your wallets'}</h2>
    <small>{studio.doc.wallets.length} / 64</small>
  </div>
  <p>
    {studio.demo
      ? 'Try these in the preview. Add one wallet or paste a list to replace all samples.'
      : 'The first wallet opens by default. Select a row to check its full address.'}
  </p>
  <button
    class="primary wide"
    disabled={studio.doc.wallets.length >= 64}
    onclick={() => {
      query = '';
      studio.addWallet();
    }}><Plus size={17} />Add wallet</button
  >
  {#if !studio.demo && (studio.wallets.length > 5 || filter)}
    <label class="search">
      <Search size={16} />
      <input
        type="search"
        aria-label="Filter wallets"
        placeholder="Currency, network or address"
        spellcheck="false"
        autocomplete="off"
        bind:value={query}
      />
    </label>
  {/if}
  {#if entries.length}
    <ol aria-label="Wallet order">
      {#each entries as { wallet, i } (walletKey(wallet))}
        {@const current = studio.index === i}
        {@const id = 'wallet-' + i}
        <li class:current>
          <div class="entry">
            <button
              class="pick"
              aria-pressed={current && !studio.showStack}
              title={wallet.name + ' · ' + wallet.network}
              onclick={(e) => preview(i, e.currentTarget)}
            >
              <span class="token">{@html coin(wallet)}</span>
              <span class="identity" {id}>
                <span>
                  <strong>{wallet.symbol}</strong>
                  {#if !studio.demo && i === 0}<small class="default">Default</small>{/if}
                </span>
                <small>{wallet.network}</small>
              </span>
            </button>
            {#if !studio.demo}
              {#if studio.wallets.length > 1 && !filter}
                <button
                  class="icon"
                  title="Move up"
                  aria-label="Move up"
                  aria-describedby={id}
                  disabled={!i}
                  onclick={(e) => move(i, i - 1, e.currentTarget)}><ArrowUp /></button
                >
                <button
                  class="icon"
                  title="Move down"
                  aria-label="Move down"
                  aria-describedby={id}
                  disabled={i === studio.wallets.length - 1}
                  onclick={(e) => move(i, i + 1, e.currentTarget)}><ArrowDown /></button
                >
              {/if}
              <button
                class="icon"
                title="Edit wallet"
                aria-label={'Edit ' + wallet.symbol}
                aria-describedby={id}
                onclick={() => {
                  query = '';
                  studio.addWallet(i);
                }}><Pencil /></button
              >
            {/if}
          </div>
          {#if current && !studio.demo}
            <div class="destination">
              <small>Address</small>
              <code>{wallet.address}</code>
              {#if wallet.memo}
                <small>Memo or tag</small>
                <code>{wallet.memo}</code>
              {/if}
              {#if wallet.color}
                <small class="color"
                  ><span style:background={wallet.color}></span>{wallet.color} wallet color</small
                >
              {/if}
              {#if i !== 0}
                <button class="link" onclick={(e) => move(i, 0, e.currentTarget)}>
                  <Pin size={14} />Make default
                </button>
              {/if}
            </div>
          {/if}
        </li>
      {/each}
    </ol>
  {:else}
    <div class="row">
      <p>No matching wallets.</p>
      <button class="link" onclick={() => (query = '')}>Clear filter</button>
    </div>
  {/if}
</section>
{#if studio.wallets.length > 1}
  <section>
    <h2>Currency switcher</h2>
    <Field {studio} field="selector" label="Currency switcher" segments />
  </section>
{/if}

<style>
  ol {
    display: grid;
    gap: 7px;
    grid-template-columns: minmax(0, 1fr);
    padding: 0;
    margin: 0;
    list-style: none;
  }
  li {
    border: 1px solid var(--line);
    border-radius: 8px;
  }
  li.current {
    border-color: var(--selected);
  }
  .entry {
    display: flex;
    align-items: center;
    padding: 4px;
    border-radius: 7px;
  }
  .entry:hover,
  .current .entry {
    background: var(--field);
  }
  .pick {
    flex: 1;
    gap: 9px;
    text-align: left;
    justify-content: flex-start;
    padding: 5px;
    border-radius: 5px;
    overflow-wrap: anywhere;
  }
  .identity {
    min-width: 0;
  }
  .identity > span,
  .color {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 2px 6px;
  }
  .default {
    font-size: 11px;
    color: var(--selected);
    font-weight: 650;
  }
  .destination {
    padding: 10px 12px 12px;
    display: grid;
    gap: 2px;
    justify-items: start;
  }
  .destination > * + small,
  .destination button {
    margin-top: 6px;
  }
  .destination .link {
    color: var(--selected);
  }
  .color span {
    width: 12px;
    height: 12px;
    border: 1px solid var(--line);
    border-radius: 3px;
  }
  code {
    font-size: 12px;
    line-height: 1.6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    user-select: all;
  }
</style>
