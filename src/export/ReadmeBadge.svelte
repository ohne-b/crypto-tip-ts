<script lang="ts">
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import { untrack } from 'svelte';
  import type { Studio } from '../editor/studio.svelte';
  import { foreground } from '../renderer/config';
  import Code from './Code.svelte';
  import { outputData } from './files';
  import { badgeMarkdown, badgeStyles, type BadgeOptions, shieldsImage } from './shields';
  let { studio, base }: { studio: Studio; base: string } = $props();
  let url = $state(untrack(() => base));
  let wallet = $state<number | 'all'>('all');
  let badge = $state<BadgeOptions>({
    message: 'Leave a tip',
    label: 'crypto',
    style: 'flat',
    left: '#383D49',
    right: untrack(() => studio.doc.color),
  });
  let image = $derived(shieldsImage(badge));
  let link = $derived(
    outputData(studio.doc, 'link', wallet === 'all' ? 0 : wallet, url, wallet === 'all' ? 'all' : 'selected'),
  );
  let code = $derived(badgeMarkdown(badge, link.kind === 'web' ? link.link : ''));
</script>

<div class="sampleBadge">
  <div
    class="badge"
    class:large={badge.style === 'for-the-badge'}
    class:square={badge.style === 'flat-square'}
    class:plastic={badge.style === 'plastic'}
  >
    {#if badge.label.trim()}<span style:background-color={badge.left} style:color={foreground(badge.left)}
        >{badge.label.trim()}</span
      >{/if}
    <span style:background-color={badge.right} style:color={foreground(badge.right)}
      >{badge.message.trim() || '…'}</span
    >
  </div>
  {#if image}<a href={image} class="link" target="_blank" rel="noreferrer"
      >View on Shields.io <ExternalLink size={13} /></a
    >{/if}
</div>
<div class="pair">
  <label class="field">Label <input placeholder="Optional" maxlength="36" bind:value={badge.label} /></label>
  <label class="field">Message <input required maxlength="48" bind:value={badge.message} /></label>
</div>
<div class="row wrap">
  <label class="row"
    >Label color<input type="color" disabled={!badge.label.trim()} bind:value={badge.left} /></label
  >
  <label class="row">Message color<input type="color" bind:value={badge.right} /></label>
  <select aria-label="Badge style" bind:value={badge.style}>
    {#each badgeStyles as style}<option>{style}</option>{/each}
  </select>
</div>
{#if studio.wallets.length > 1}
  <label class="row"
    >Click opens
    <select aria-label="Badge wallets" bind:value={wallet}>
      <option value="all">All wallets</option>
      {#each studio.wallets as w, i}<option value={i}>{w.symbol} · {w.network} only</option>{/each}
    </select>
  </label>
{/if}
<label class="field"
  >Published editor URL<input type="url" bind:value={url} placeholder="https://example.org/tip-ts/" /></label
>
<p>
  Paste this line in your README. Shields.io serves the badge using the text and colors above. The link opens
  your card and includes the selected public addresses and memos.
</p>
{#if !image}<p role="alert">Enter a badge message.</p>
{:else if !code}<p role="alert">Enter the HTTPS address of a published editor.</p>
{:else if link.kind === 'web'}
  {#if code.length > 4000}<p class="warning">Long link. Check the rendered README before sharing.</p>{/if}
  <Code {code} action="Copy Markdown">
    <a class="secondary" target="_blank" href={link.link} rel="noreferrer"
      >Open card <ExternalLink size={14} /></a
    >
  </Code>
{/if}

<style>
  .sampleBadge {
    display: grid;
    justify-items: center;
    gap: 10px;
    padding: 18px 10px 12px;
    border-radius: 8px;
    background: var(--field);
  }
  .badge {
    display: flex;
    text-align: center;
    font:
      14px/1.35 Verdana,
      sans-serif;
    border-radius: 4px;
    overflow: hidden;
    max-width: 100%;
  }
  .badge span {
    display: grid;
    place-items: center;
    padding: 4px 8px;
    overflow-wrap: anywhere;
    min-width: 0;
  }
  .badge.square,
  .badge.large {
    border-radius: 0;
  }
  .large {
    font-weight: 700;
    letter-spacing: 1px;
    text-transform: uppercase;
  }
  .large span {
    padding: 8px 12px;
  }
  .plastic span {
    background-image: linear-gradient(#fff5, transparent 50%, #0003 51%, transparent);
  }
  .wrap {
    font-size: 13px;
  }
  .wrap input[type='color'] {
    box-shadow: 0 0 0 1px var(--line);
  }
</style>
