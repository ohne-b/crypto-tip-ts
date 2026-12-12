<script lang="ts">
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Plus from '@lucide/svelte/icons/plus';
  import Search from '@lucide/svelte/icons/search';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { tick } from 'svelte';
  import { coin, isAddress, isText, type Wallet } from '../renderer/config';
  import type { Asset } from '../data/catalog';
  import { loadDraft, searchAssets } from './project';
  import type { Studio } from './studio.svelte';
  let { studio }: { studio: Studio } = $props();
  const edit = $derived(studio.editing);
  let query = $state('');
  let results = $derived(searchAssets(query));
  let picked = $state(false);
  let initial = $derived(edit === null ? undefined : studio.wallets[edit]);
  let wallet = $state<Wallet>({ name: '', symbol: '', network: '', address: '' });
  let error = $state('');
  let custom = $state(false);
  let limit = $state(40);
  let addressField = $state<HTMLInputElement>();
  $effect(() => {
    if (initial) wallet = { ...initial };
  });
  async function choose(asset?: Asset) {
    wallet = {
      symbol: asset?.symbol ?? '',
      name: asset?.name ?? '',
      network: asset?.network ?? '',
      address: '',
    };
    picked = true;
    custom = !asset;
    await tick();
    if (asset) addressField?.focus();
  }
  function save() {
    const item: Wallet = {
      name: wallet.name.trim(),
      symbol: wallet.symbol.trim().toUpperCase(),
      network: wallet.network.trim(),
      address: wallet.address.trim(),
      memo: wallet.memo?.trim(),
      color: wallet.color,
    };
    if (!isAddress(item.address) || item.address.includes('-not-a-wallet-')) {
      error = 'Enter a public address without spaces, payment links or sample text.';
      return;
    }
    if (!isText(item.name) || !isText(item.symbol, 16) || !isText(item.network)) {
      error = 'Enter the currency name, symbol and network.';
      return;
    }
    try {
      const wallets = [...studio.doc.wallets];
      const index = edit ?? wallets.length;
      wallets[index] = item;
      const checked = loadDraft({ ...studio.doc, wallets });
      studio.change({ wallets: checked.wallets }, '', index);
      studio.modal = studio.resumeExport ? 'export' : null;
      if (!studio.resumeExport) studio.notify(edit === null ? 'Wallet added' : 'Wallet updated');
    } catch (e) {
      error = e instanceof Error ? e.message : 'Check your address and memo.';
    }
  }
  function remove() {
    studio.change({ wallets: studio.wallets.filter((_, i) => i !== edit) }, '', 0);
    studio.modal = null;
    studio.notify('Wallet removed. Use undo to restore it.');
  }
</script>

{#if !picked && !initial}
  {#if studio.resumeExport}<p>
      Export needs a public receiving address. This replaces the sample wallets.
    </p>{/if}
  <label class="search"
    ><Search size={18} /><input
      aria-label="Find a currency"
      type="search"
      placeholder="Search currency or network"
      bind:value={query}
      oninput={() => (limit = 40)}
    /></label
  >
  <div class="results">
    {#each results.slice(0, limit) as asset}
      <button class="assetName" onclick={() => choose(asset)}>
        <span class="token">{@html coin(asset)}</span>
        <span>{asset.name}<small>{asset.symbol} · {asset.network}</small></span>
        <ChevronRight size={16} />
      </button>
    {:else}<p>No matching currency. Add a custom asset below.</p>{/each}
    {#if results.length > limit}<button class="link wide" onclick={() => (limit += 60)}>Show more</button
      >{/if}
  </div>
  <button class="secondary wide" onclick={() => choose()}><Plus size={16} />Custom asset</button>
{:else}
  <form
    onsubmit={(e) => {
      e.preventDefault();
      save();
    }}
  >
    {#if !initial}<button
        type="button"
        class="link"
        onclick={() => {
          picked = false;
          error = '';
        }}><ArrowLeft size={16} />Change currency</button
      >{/if}
    {#if !custom && !initial}
      <div class="assetName">
        <span class="token">{@html coin(wallet)}</span>{wallet.name} · {wallet.symbol}
      </div>
    {:else}
      <div class="pair">
        <label class="field">Currency name<input maxlength="48" required bind:value={wallet.name} /></label>
        <label class="field">Symbol<input maxlength="16" required bind:value={wallet.symbol} /></label>
      </div>
    {/if}
    <label class="field">Network<input maxlength="48" required bind:value={wallet.network} /></label>
    <label class="field"
      >Public receiving address<input
        bind:this={addressField}
        placeholder="Paste your public address"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        bind:value={wallet.address}
        maxlength="512"
        required
      /></label
    >
    <p>
      Only enter a public address. Never paste a private key or recovery phrase. Check the network in your
      wallet.
    </p>
    <label class="field"
      >Memo or destination tag<input placeholder="Optional" maxlength="128" bind:value={wallet.memo} /></label
    >
    <div class="row">
      <label class="check"
        ><input
          type="checkbox"
          checked={!!wallet.color}
          onchange={(e) => (wallet.color = e.currentTarget.checked ? studio.doc.color : undefined)}
        />Custom wallet color</label
      >
      {#if wallet.color}<input type="color" aria-label="Wallet color" bind:value={wallet.color} />{/if}
    </div>
    {#if error}<p role="alert">{error}</p>{/if}
    <div class="row">
      {#if initial}<button type="button" class="icon danger" aria-label="Remove wallet" onclick={remove}
          ><Trash2 /></button
        >{/if}
      <button class="primary wide" type="submit"
        >{studio.resumeExport ? 'Continue to export' : initial ? 'Save changes' : 'Save wallet'}</button
      >
    </div>
  </form>
{/if}
