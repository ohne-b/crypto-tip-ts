<script lang="ts">
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import Check from '@lucide/svelte/icons/check';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import ClipboardList from '@lucide/svelte/icons/clipboard-list';
  import Plus from '@lucide/svelte/icons/plus';
  import Search from '@lucide/svelte/icons/search';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { tick, untrack } from 'svelte';
  import { coin, validColor, type Wallet } from '../renderer/config';
  import { COINS, type Asset } from '../data/catalog';
  import { loadDraft, searchAssets } from './project';
  import PasteWallets from './PasteWallets.svelte';
  import { prepareWallet, walletKey } from './wallet';
  import type { Studio } from './studio.svelte';

  let { studio }: { studio: Studio } = $props();
  const edit = untrack(() => studio.editing);
  const initial = untrack(() => (edit === null ? undefined : studio.doc.wallets[edit]));
  const empty = { name: '', symbol: '', network: '', address: '' };
  let wallet = $state<Wallet>({ ...(initial ?? empty) });
  let view = $state<'search' | 'form' | 'remove' | 'paste'>(initial ? 'form' : 'search');
  let custom = $state(!!initial);
  let error = $state('');
  let query = $state('');
  let limit = $state(40);
  let results = $derived(searchAssets(query));
  let existing = $derived(new Set(studio.doc.wallets.map(walletKey)));
  let cursor = $derived(results.findIndex((asset) => !existing.has(walletKey(asset))));
  let symbol = $derived(wallet.symbol.trim().toUpperCase());
  let networks = $derived(COINS.filter((asset) => asset.symbol === symbol));
  let search = $state<HTMLInputElement>();
  let list = $state<HTMLDivElement>();
  let nameField = $state<HTMLInputElement>();
  let addressField = $state<HTMLTextAreaElement>();
  let cancel = $state<HTMLButtonElement>();
  let removeControl = $state<HTMLButtonElement>();

  async function choose(asset?: Asset) {
    wallet = asset
      ? { name: asset.name, symbol: asset.symbol, network: asset.network, address: '' }
      : { ...empty };
    custom = !asset;
    view = 'form';
    await tick();
    (asset ? addressField : nameField)?.focus();
  }
  async function back() {
    error = '';
    view = 'search';
    await tick();
    search?.focus();
  }
  function navigate(event: KeyboardEvent) {
    if (event.isComposing || !list) return;
    if (event.key === 'Enter' && event.target === search && query.trim()) {
      event.preventDefault();
      list.querySelector<HTMLButtonElement>('.assetName:enabled')?.click();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const entries = Array.from(list.querySelectorAll<HTMLButtonElement>('button:enabled'));
      const index = entries.findIndex((entry) => entry === event.target);
      const next = index + (event.key === 'ArrowDown' ? 1 : -1);
      (next < 0 ? search : entries[next])?.focus();
    }
  }
  async function showMore() {
    const start = limit;
    limit += 60;
    await tick();
    const added = Array.from(list?.querySelectorAll<HTMLButtonElement>('button') ?? []).slice(start);
    added.find((button) => !button.disabled)?.focus();
  }
  function save() {
    try {
      const wallets = [...studio.doc.wallets];
      const index = edit ?? wallets.length;
      wallets[index] = prepareWallet(
        wallet,
        wallets.filter((_, i) => i !== edit),
      );
      const checked = loadDraft({ ...studio.doc, wallets });
      studio.change({ wallets: checked.wallets }, '', index);
      studio.modal = studio.resumeExport ? 'export' : null;
      if (!studio.resumeExport) studio.notify(edit === null ? 'Wallet added' : 'Wallet updated');
    } catch (e) {
      error = e instanceof Error ? e.message : 'Check your address and memo.';
    }
  }
  function remove() {
    const wallets = studio.doc.wallets.filter((_, i) => i !== edit);
    const index = wallets.indexOf(studio.current);
    studio.change({ wallets }, '', index < 0 ? 0 : index);
    studio.modal = null;
    studio.notify('Wallet removed. Use undo to restore it.');
  }
</script>

{#if view === 'search'}
  {#if studio.demo}
    <p>
      {studio.resumeExport
        ? 'Add a public receiving address to export. This replaces the samples.'
        : 'Your first wallet replaces all samples.'}
    </p>
  {/if}
  <span hidden id="currency-shortcuts">Use the arrow keys to browse currencies and Enter to choose one.</span>
  <label class="search">
    <Search size={18} />
    <input
      bind:this={search}
      aria-label="Find a currency"
      aria-describedby="currency-shortcuts"
      type="search"
      placeholder="Currency or network"
      bind:value={query}
      onkeydown={navigate}
      oninput={() => {
        limit = 40;
        if (list) list.scrollTop = 0;
      }}
    />
  </label>
  <div class="row">
    <h2>Currencies</h2>
    <small role="status">{results.length.toLocaleString()} {results.length === 1 ? 'match' : 'matches'}</small
    >
  </div>
  <div class="results" bind:this={list} role="toolbar" aria-label="Currencies" aria-orientation="vertical">
    {#each results.slice(0, limit) as asset, i (asset)}
      {@const used = existing.has(walletKey(asset))}
      <button
        class="assetName"
        disabled={used}
        tabindex={cursor === i ? 0 : -1}
        onfocus={() => (cursor = i)}
        onclick={() => choose(asset)}
        onkeydown={navigate}
      >
        <span class="token">{@html coin(asset)}</span>
        <span>{asset.name}<small>{asset.symbol} · {asset.network}</small></span>
        {#if used}<small class="added"><Check size={14} />Added</small>{:else}<ChevronRight size={16} />{/if}
      </button>
    {:else}<p>No matches. Check the spelling or add a custom asset.</p>{/each}
    {#if results.length > limit}
      <button
        class="link wide"
        tabindex={cursor < 0 || cursor >= limit ? 0 : -1}
        onclick={showMore}
        onkeydown={navigate}>Show more</button
      >
    {/if}
  </div>
  <div class="pair choices">
    <button class="secondary" onclick={() => choose()}><Plus size={16} />Custom asset</button>
    <button class="secondary" onclick={() => (view = 'paste')}><ClipboardList size={16} />Paste list</button>
  </div>
{:else if view === 'paste'}
  <PasteWallets {studio} {back} />
{:else if view === 'remove' && initial}
  <p>Remove <strong>{initial.symbol} · {initial.network}</strong> from this project?</p>
  <code>{initial.address}</code>
  {#if studio.wallets.length === 1}
    <p>The editor will show sample wallets again until you add another.</p>
  {/if}
  <div class="pair">
    <button
      class="secondary"
      bind:this={cancel}
      onclick={async () => {
        view = 'form';
        await tick();
        removeControl?.focus();
      }}>Cancel</button
    >
    <button class="secondary danger" onclick={remove}><Trash2 size={16} />Remove</button>
  </div>
{:else}
  <form
    onsubmit={(e) => {
      e.preventDefault();
      save();
    }}
    oninput={() => (error = '')}
  >
    {#if !initial}
      <div class="row wrap">
        {#if !custom}
          <div class="identity">
            <span class="token">{@html coin(wallet)}</span>
            <span>{wallet.name}<small>{wallet.symbol}</small></span>
          </div>
        {/if}
        <button type="button" class="link" onclick={back}><ArrowLeft size={16} />Change currency</button>
      </div>
    {/if}
    {#if custom}
      <div class="pair">
        <label class="field"
          >Currency name<input bind:this={nameField} required bind:value={wallet.name} /></label
        >
        <label class="field"
          >Symbol<input required bind:value={wallet.symbol} autocapitalize="characters" /></label
        >
      </div>
    {/if}
    <label class="field">Network<input list="wallet-networks" required bind:value={wallet.network} /></label>
    <datalist id="wallet-networks">
      {#each networks as asset}<option value={asset.network}></option>{/each}
    </datalist>
    <label class="field">
      Public receiving address
      <textarea
        bind:this={addressField}
        placeholder="Paste your public address"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        aria-describedby="wallet-hint"
        rows="2"
        bind:value={wallet.address}
        required
      ></textarea>
    </label>
    <p id="wallet-hint">
      Check the network and full address in your wallet. Never paste a private key or recovery phrase.
    </p>
    <label class="field"
      >Memo or destination tag<textarea
        rows="1"
        class="memo"
        placeholder="Optional"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        bind:value={wallet.memo}
      ></textarea></label
    >
    <div class="row wrap">
      <label class="check">
        <input
          type="checkbox"
          checked={wallet.color !== undefined}
          onchange={(e) => (wallet.color = e.currentTarget.checked ? studio.doc.color : undefined)}
        />
        Custom wallet color
      </label>
      {#if wallet.color !== undefined}
        <span class="hex">
          <input
            type="color"
            aria-label="Wallet color"
            value={validColor(wallet.color) ? wallet.color : studio.doc.color}
            oninput={(e) => (wallet.color = e.currentTarget.value.toUpperCase())}
          />
          <input aria-label="Wallet hex" spellcheck="false" bind:value={wallet.color} />
        </span>
      {/if}
    </div>
    {#if error}<p role="alert">{error}</p>{/if}
    <div class="row">
      {#if initial}
        <button
          type="button"
          class="icon danger"
          title="Remove wallet"
          aria-label="Remove wallet"
          bind:this={removeControl}
          onclick={async () => {
            view = 'remove';
            await tick();
            cancel?.focus();
          }}><Trash2 /></button
        >
      {/if}
      <button class="primary wide" type="submit">
        {studio.resumeExport ? 'Continue to export' : initial ? 'Save changes' : 'Save wallet'}
      </button>
    </div>
  </form>
{/if}

<style>
  @media (max-width: 360px) {
    .choices :global(svg) {
      display: none;
    }
  }
  .results {
    margin-block: -6px;
    scrollbar-gutter: stable;
  }
  .results button:focus-visible {
    outline-offset: -2px;
  }
  .added,
  .identity {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .identity small {
    display: block;
  }
  .added {
    margin-left: auto;
  }
  #wallet-hint {
    margin-top: -6px;
  }
  .memo {
    min-height: 2.8em;
  }
  .hex {
    width: 126px;
  }
  code {
    overflow-wrap: anywhere;
    user-select: all;
  }
</style>
