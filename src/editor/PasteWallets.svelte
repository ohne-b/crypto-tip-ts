<script lang="ts">
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import { onMount, tick } from 'svelte';
  import { coin, type Wallet } from '../renderer/config';
  import { loadDraft } from './project';
  import type { Studio } from './studio.svelte';
  import { reviewWalletList } from './wallet-list';

  let { studio, back }: { studio: Studio; back: () => void } = $props();
  let text = $state('');
  let errors = $state.raw<string[]>([]);
  let wallets = $state.raw<Wallet[]>([]);
  let input = $state<HTMLTextAreaElement>();
  let list = $state<HTMLOListElement>();

  onMount(() => input?.focus());
  async function review() {
    ({ wallets, errors } = reviewWalletList(text, studio.doc.wallets));
    await tick();
    (errors.length ? input : list)?.focus();
  }
  async function revise() {
    wallets = [];
    await tick();
    input?.focus();
  }
  function save() {
    const current = studio.doc.wallets;
    try {
      const checked = loadDraft({ ...studio.doc, wallets: [...current, ...wallets] });
      studio.change({ wallets: checked.wallets }, '', current.length);
      studio.modal = studio.resumeExport ? 'export' : null;
      if (!studio.resumeExport)
        studio.notify(wallets.length === 1 ? 'Wallet added' : `${wallets.length} wallets added`);
    } catch (error) {
      errors = [error instanceof Error ? error.message : 'Check the wallet list.'];
      revise();
    }
  }
</script>

{#if !wallets.length}
  <div class="row wrap">
    <button class="link" onclick={back}><ArrowLeft size={16} />Currencies</button>
    <small>{studio.doc.wallets.length} of 64 wallets</small>
  </div>
  <p id="list-hint">
    Paste one public wallet per row. Separate columns with commas or tabs. Use a symbol and network from the
    currency list. Never paste private keys or recovery phrases.
  </p>
  <label class="field">
    Wallet list
    <textarea
      bind:this={input}
      rows="5"
      placeholder={'symbol,network,address,memo,color\nBTC,Bitcoin,btc-not-a-wallet-01\nUSDC,Base,usdc-not-a-wallet-02,000007,#2555FF'}
      bind:value={text}
      spellcheck="false"
      autocapitalize="off"
      autocomplete="off"
      aria-describedby="list-hint list-format"
      aria-invalid={errors.length > 0}
      oninput={() => (errors = [])}
    ></textarea>
  </label>
  <p id="list-format">
    Symbol, network, address, memo, color. Memo and color are optional. To set a color without a memo, leave
    the fourth column empty.
  </p>
  {#if errors.length}
    <div role="alert" class="results">
      {#each errors as error}<p>{error}</p>{/each}
    </div>
  {/if}
  <button class="primary wide" disabled={!text.trim()} onclick={review}>Review wallets</button>
{:else}
  <div class="row wrap">
    <h2>Review {wallets.length} {wallets.length === 1 ? 'wallet' : 'wallets'}</h2>
    <button class="link" onclick={revise}><ArrowLeft size={16} />Edit list</button>
  </div>
  <p>
    Compare every address, network and memo with your wallet. {studio.demo
      ? 'The first row will be your default.'
      : 'Your current default stays first.'}
  </p>
  <ol aria-label="Wallets to add" tabindex="-1" bind:this={list}>
    {#each wallets as wallet}
      <li>
        <span class="token">{@html coin(wallet)}</span>
        <div>
          <strong>{wallet.symbol} · {wallet.network}</strong>
          <code>{wallet.address}</code>
          {#if wallet.memo}<small>Memo <code>{wallet.memo}</code></small>{/if}
          {#if wallet.color}<small
              >Color <span class="swatch" style:background={wallet.color}></span>{wallet.color}</small
            >{/if}
        </div>
      </li>
    {/each}
  </ol>
  <button class="primary wide" onclick={save}>
    {studio.resumeExport
      ? 'Continue to export'
      : wallets.length === 1
        ? 'Add 1 wallet'
        : `Add ${wallets.length} wallets`}
  </button>
{/if}

<style>
  [role='alert'] {
    max-height: 20dvh;
  }
  [role='alert'] p {
    color: inherit;
  }
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    padding: 12px 4px;
    border-top: 1px solid var(--line);
  }
  li > div {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  code {
    display: block;
    font-size: 13px;
    white-space: pre-wrap;
  }
  small {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .swatch {
    width: 12px;
    height: 12px;
    border: 1px solid var(--line);
    border-radius: 3px;
  }
</style>
