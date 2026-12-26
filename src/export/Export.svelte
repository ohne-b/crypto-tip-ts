<script lang="ts">
  import BookOpen from '@lucide/svelte/icons/book-open';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import CodeXml from '@lucide/svelte/icons/code-xml';
  import Download from '@lucide/svelte/icons/download';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import FolderArchive from '@lucide/svelte/icons/folder-archive';
  import Link from '@lucide/svelte/icons/link-2';
  import QrCode from '@lucide/svelte/icons/qr-code';
  import { untrack } from 'svelte';
  import Field from '../editor/Field.svelte';
  import type { Studio } from '../editor/studio.svelte';
  import { coin, shorten, type Wallet } from '../renderer/config';
  import Bundle from './Bundle.svelte';
  import Code from './Code.svelte';
  import Images from './Images.svelte';
  import PublishedURL from './PublishedURL.svelte';
  import ReadmeBadge from './ReadmeBadge.svelte';
  import Website from './Website.svelte';
  import { badgeLabel, tipBadge } from './badge';
  import { linkedBadge } from './shields';
  import { publishedBase } from './embed';
  import { download, prepareExports } from './files';

  let { studio }: { studio: Studio } = $props();
  const tabs = [
    ['Website', CodeXml],
    ['README', BookOpen],
    ['QR code', QrCode],
    ['Link', Link],
    ['Bundle', FolderArchive],
  ] as const;
  type Tab = (typeof tabs)[number][0];
  const initial = untrack(() => ({
    mode: studio.mode,
    target: studio.exportTarget,
    index: studio.index,
    stack: studio.showStack,
  }));
  const destination = initial.target ?? initial.mode;
  let tab = $state<Tab>(
    destination === 'Hosted badge'
      ? 'README'
      : destination === 'React' || destination === 'Card' || destination === 'Button'
        ? 'Website'
        : destination,
  );
  let base = $state(publishedBase);
  let button = $state(initial.mode === 'Button');
  let hostedBadge = $state(destination === 'Hosted badge');
  let language = $state<'HTML' | 'React'>(destination === 'React' ? 'React' : 'HTML');
  let localBadge = $state(false);
  let onlyOne = $state(false);
  let first = $state(0);
  let readme = $state<number | 'all'>(initial.stack ? 'all' : initial.index);
  let qr = $state(initial.index);
  let outputs = $derived(prepareExports(studio.doc));
  let out = $derived(
    tab === 'README' && !hostedBadge
      ? outputs.readme(readme)
      : tab === 'QR code'
        ? outputs.qr(qr)
        : outputs.web(first, tab === 'Website' && button, base, onlyOne ? 'selected' : 'all'),
  );
</script>

{#snippet review(wallets: Wallet[])}
  {@const firstWallet = wallets[0]}
  <details class="review">
    <summary>
      <span class="token">{@html coin(firstWallet)}</span>
      <span class="assetLabel">
        {wallets.length === 1
          ? firstWallet.symbol + ' · ' + firstWallet.network
          : 'Review all ' + wallets.length + ' wallets'}
      </span>
      {#if wallets.length === 1}<small dir="ltr">{shorten(firstWallet.address, { addressChars: 6 })}</small
        >{/if}
      <ChevronDown size={16} />
    </summary>
    <div class="destinations">
      <p>Verify each public address, network and memo before publishing.</p>
      {#each wallets as wallet}
        <div>
          <strong>{wallet.symbol} · {wallet.network}</strong>
          <code dir="ltr">{wallet.address}</code>
          {#if wallet.memo}<span>Memo or tag <bdi>{wallet.memo}</bdi></span>{/if}
        </div>
      {/each}
    </div>
  </details>
{/snippet}

<div class="exportBody">
  <div class="destinationsBar" role="group" aria-label="Export destination">
    {#each tabs as [name, Icon]}
      <button aria-pressed={tab === name} onclick={() => (tab = name)}><Icon size={18} />{name}</button>
    {/each}
  </div>
  {#if tab === 'README'}
    <div class="seg" role="group" aria-label="README format">
      <button aria-pressed={!hostedBadge} onclick={() => (hostedBadge = false)}>Card image</button>
      <button aria-pressed={hostedBadge} onclick={() => (hostedBadge = true)}>Hosted badge</button>
    </div>
  {/if}
  {#if tab === 'README' && hostedBadge && out.kind === 'web'}
    {#if studio.wallets.length > 1}
      <label class="row"
        >Click opens
        <select
          aria-label="Badge wallets"
          value={onlyOne ? first : 'all'}
          onchange={(e) => {
            onlyOne = e.currentTarget.value !== 'all';
            if (onlyOne) first = Number(e.currentTarget.value);
          }}
        >
          <option value="all">All wallets</option>
          {#each studio.wallets as w, i}<option value={i}>{w.symbol} · {w.network} only</option>{/each}
        </select>
      </label>
    {/if}
    {@render review(out.config.wallets)}
    <ReadmeBadge bind:base {studio} link={out.link} />
  {:else if tab === 'Bundle'}
    {@render review(studio.doc.wallets)}
    <Bundle {studio} />
  {:else}
    {#if studio.wallets.length > 1}
      <label class="row">
        {out.kind === 'web' && !onlyOne ? 'Opens first' : 'Wallet'}
        <select
          aria-label="Export wallet"
          value={tab === 'README' ? readme : tab === 'QR code' ? qr : first}
          onchange={(e) => {
            const value = e.currentTarget.value;
            if (tab === 'README') readme = value === 'all' ? 'all' : Number(value);
            else if (tab === 'QR code') qr = Number(value);
            else first = Number(value);
          }}
        >
          {#each studio.wallets as w, i}
            <option value={i}>{w.symbol} · {w.network} · {shorten(w.address, { addressChars: 5 })}</option>
          {/each}
          {#if tab === 'README'}<option value="all">Stack all wallets</option>{/if}
        </select>
      </label>
      {#if out.kind === 'web'}
        <label class="check"><input type="checkbox" bind:checked={onlyOne} />Only export this wallet</label>
      {/if}
    {/if}
    {@render review(out.kind === 'web' ? out.config.wallets : out.kind === 'qr' ? [out.w] : out.ws)}
    {#if out.kind !== 'web'}
      <Images {out} {studio} />
    {:else if tab === 'Website'}
      <Website {out} bind:language bind:base bind:button label={studio.doc.buttonLabel} />
    {:else}
      <div class="seg" role="group" aria-label="Link format">
        <button aria-pressed={!localBadge} onclick={() => (localBadge = false)}>Share link</button>
        <button aria-pressed={localBadge} onclick={() => (localBadge = true)}>README badge</button>
      </div>
      <PublishedURL bind:base />
      {#if !base}<p>Enter the URL of a published editor to create a share link.</p>{/if}
      {#if out.link.length > 4000}<p class="warning">This link is long. Test it before sharing.</p>{/if}
      <p>Anyone with the link can read the included public addresses and memos.</p>
      {#if localBadge}
        {@const art = tipBadge(out.config, studio.doc.buttonLabel)}
        <img
          class="badge"
          alt="Tip badge"
          src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art)}
        />
        <Field {studio} field="buttonLabel" label="Badge label" limit={48} />
        <p>This badge uses your tip button style and label. Save tip-badge.svg beside your README.</p>
        <Code
          code={linkedBadge(badgeLabel(studio.doc.buttonLabel), './tip-badge.svg', out.link)}
          action="Copy Markdown"
        >
          <button class="secondary" onclick={() => download('tip-badge.svg', 'image/svg+xml', art)}>
            <Download size={16} />Save badge
          </button>
        </Code>
      {:else if out.link}
        <Code code={out.link} action="Copy link">
          <a class="secondary" target="_blank" rel="noreferrer" href={out.link}
            >Open link<ExternalLink size={16} /></a
          >
        </Code>
      {/if}
    {/if}
  {/if}
</div>

<style>
  .exportBody {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .destinationsBar {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 4px;
    background: var(--field);
    border-radius: 9px;
    padding: 4px;
  }
  .destinationsBar button {
    flex-direction: column;
    gap: 6px;
    color: var(--sub);
    border-radius: 6px;
    font-size: 12px;
    font-weight: 580;
    padding-block: 9px;
    white-space: nowrap;
  }
  .destinationsBar button:hover {
    color: var(--ink);
  }
  .destinationsBar button[aria-pressed='true'] {
    color: var(--selected);
    background: var(--active);
    box-shadow: var(--shadow);
  }
  .review {
    padding: 9px 0;
    border-block: 1px solid var(--line);
  }
  .review summary {
    font-size: 13px;
    gap: 8px;
  }
  .assetLabel {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .review small {
    max-width: 46%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
    font-family: ui-monospace, Consolas, monospace;
  }
  .destinations {
    max-height: 28dvh;
    overflow: auto;
    font-size: 13px;
    overflow-wrap: anywhere;
    overscroll-behavior: contain;
  }
  .destinations div {
    padding-top: 12px;
  }
  code {
    display: block;
    margin: 3px 0;
    user-select: all;
  }
  .badge {
    align-self: center;
  }
  @media (max-width: 380px) {
    .destinationsBar {
      gap: 1px;
    }
    .destinationsBar button {
      font-size: 11px;
    }
    .review small {
      font-size: 11px;
    }
  }
</style>
