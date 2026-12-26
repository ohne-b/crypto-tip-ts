<script lang="ts">
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import PublishedURL from './PublishedURL.svelte';
  import { foreground } from '../renderer/config';
  import Code from './Code.svelte';
  import { badgeMarkdown, badgeStyles, type BadgeOptions, shieldsImage } from './shields';
  let {
    base = $bindable(),
    badge = $bindable(),
    link,
  }: { base: string; badge: BadgeOptions; link: string } = $props();
  let image = $derived(shieldsImage(badge));
  let code = $derived(badgeMarkdown(badge, link));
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
<PublishedURL bind:base />
<p>
  Paste this line in your README. Shields.io serves the badge using the text and colors above. The link opens
  your card and includes the selected public addresses and memos.
</p>
{#if !image}<p role="alert">Enter a badge message.</p>
{:else if !base}<p>Enter the HTTPS address of a published editor.</p>
{:else if code}
  {#if code.length > 4000}<p class="warning">Long link. Check the rendered README before sharing.</p>{/if}
  <Code {code} action="Copy Markdown">
    <a class="secondary" target="_blank" href={link} rel="noreferrer">Open card <ExternalLink size={14} /></a>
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
