<script lang="ts">
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import PublishedURL from './PublishedURL.svelte';
  import { coin, foreground } from '../renderer/config';
  import type { Studio } from '../editor/studio.svelte';
  import Code from './Code.svelte';
  import { badgeLogos, badgeMarkdown, badgeStyles, type BadgeOptions, shieldsImage } from './shields';
  let { base = $bindable(), studio, link }: { base: string; studio: Studio; link: string } = $props();
  let badge = $derived<BadgeOptions>(
    studio.doc.readmeBadge ?? {
      label: 'crypto',
      message: studio.doc.buttonLabel,
      style: 'flat',
      left: '#383D49',
      right: studio.doc.triggerColor || studio.doc.color,
    },
  );
  function change<K extends keyof BadgeOptions>(field: K, value: BadgeOptions[K]) {
    studio.change({ readmeBadge: { ...badge, [field]: value } }, 'badge-' + field);
  }
  let image = $derived(shieldsImage(badge));
  let code = $derived(badgeMarkdown(badge, link));
</script>

{#snippet logo()}
  {#if badge.logo}
    <i aria-hidden="true">{@html coin({ symbol: badgeLogos[badge.logo] }, true)}</i>
  {/if}
{/snippet}

<div class="sampleBadge">
  <div
    class="badge"
    class:large={badge.style === 'for-the-badge'}
    class:square={badge.style === 'flat-square'}
    class:plastic={badge.style === 'plastic'}
  >
    {#if badge.label.trim()}<span style:background-color={badge.left} style:color={foreground(badge.left)}
        >{@render logo()}{badge.label.trim()}</span
      >{/if}
    <span style:background-color={badge.right} style:color={foreground(badge.right)}
      >{#if !badge.label.trim()}{@render logo()}{/if}{badge.message.trim() || '…'}</span
    >
  </div>
  {#if image}<a href={image} class="link" target="_blank" rel="noreferrer"
      >View on Shields.io <ExternalLink size={13} /></a
    >{/if}
</div>
<div class="pair">
  <label class="field"
    >Label <input
      placeholder="Optional"
      maxlength="36"
      value={badge.label}
      oninput={(e) => change('label', e.currentTarget.value)}
    /></label
  >
  <label class="field"
    >Message <input
      required
      maxlength="48"
      value={badge.message}
      oninput={(e) => change('message', e.currentTarget.value)}
    /></label
  >
</div>
<div class="row wrap">
  <label class="row"
    >Label color<input
      type="color"
      disabled={!badge.label.trim()}
      value={badge.left}
      oninput={(e) => change('left', e.currentTarget.value)}
    /></label
  >
  <label class="row"
    >Message color<input
      type="color"
      value={badge.right}
      oninput={(e) => change('right', e.currentTarget.value)}
    /></label
  >
  <button class="link" disabled={!studio.doc.readmeBadge} onclick={() => studio.change({ readmeBadge: null })}
    >Reset badge</button
  >
</div>
<div class="pair">
  <label class="field"
    >Style
    <select
      aria-label="Badge style"
      value={badge.style}
      onchange={(e) => change('style', e.currentTarget.value as BadgeOptions['style'])}
    >
      {#each badgeStyles as style}<option>{style}</option>{/each}
    </select>
  </label>
  <label class="field"
    >Logo
    <select
      aria-label="Badge logo"
      value={badge.logo || ''}
      onchange={(e) => change('logo', e.currentTarget.value as BadgeOptions['logo'])}
    >
      <option value="">None</option>
      {#each Object.keys(badgeLogos) as slug}<option value={slug}
          >{slug[0].toUpperCase() + slug.slice(1)}</option
        >{/each}
    </select>
  </label>
</div>
<PublishedURL bind:base />
<p>
  Paste this line in your README. Shields.io gets the badge design. The card link contains the selected public
  addresses and memos.
</p>
{#if !image}<p role="alert">Use a short message and an optional label without control characters.</p>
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
  .badge i {
    width: 15px;
    flex: none;
  }
  .badge i :global(svg) {
    display: block;
    width: 100%;
  }
  .badge span {
    display: flex;
    gap: 5px;
    align-items: center;
    justify-content: center;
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
