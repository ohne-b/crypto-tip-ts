<script lang="ts">
  import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import BookmarkPlus from '@lucide/svelte/icons/bookmark-plus';
  import Lock from '@lucide/svelte/icons/lock';
  import LockOpen from '@lucide/svelte/icons/lock-open';
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import Slash from '@lucide/svelte/icons/slash';
  import { patterns, theme, type Settings, type RangeKey } from '../renderer/config';
  import { patternLayer } from '../renderer/patterns';
  import { appearance, templates } from './project';
  import type { Studio } from './studio.svelte';
  import Art from './Art.svelte';
  import Field from './Field.svelte';
  let { studio }: { studio: Studio } = $props();
  let doc = $derived(studio.doc);
  const picks = [0, 1, 2, 4, 7, 10].map((i) => templates[i]);
  const swatches = (Object.keys(patterns) as Settings['pattern'][]).map((pattern) => ({
    pattern,
    art: patternLayer(
      {
        ...templates[0].config,
        pattern,
        patternOpacity: 100,
        showPattern: true,
        patternColor: '#FFFFFF',
        patternScale: 150,
      },
      180,
      120,
      'sample' + pattern,
    ).replaceAll('#FFFFFF', 'currentColor'),
  }));
  let end = $derived(theme({ ...doc, endColor: '' }).end.toUpperCase());
  const frames = [
    [480, 300],
    [400, 240],
    [620, 280],
    [420, 420],
    [380, 540],
  ];
</script>

{#snippet slider(field: RangeKey, label: string, unit = '')}
  <Field {studio} {field} {label} {unit} />
{/snippet}
<section class="compactTemplates">
  <div class="row">
    <h2>Templates</h2>
    <button class="link" onclick={() => (studio.modal = 'gallery')}
      >View all <ArrowUpRight size={14} /></button
    >
  </div>
  <div class="templates">
    {#each picks as item}
      <button
        title={item.title}
        aria-label={item.title}
        aria-pressed={doc.color === item.config.color && doc.style === item.config.style}
        onclick={() => studio.change(appearance(item.config))}
      >
        <Art config={item.config} />
      </button>
    {/each}
  </div>
</section>
<section>
  <div class="row">
    <h2>Background</h2>
    <Field {studio} field="finish" label="Fill" segments />
  </div>
  {#if studio.current.color}
    <div class="row">
      <small>{studio.current.symbol} uses a custom color</small><button
        class="link"
        onclick={() =>
          studio.change({
            wallets: doc.wallets.map((w, i) => (studio.index === i ? { ...w, color: undefined } : w)),
          })}>Use card color</button
      >
    </div>
  {/if}
  <div class="pair">
    <Field {studio} field="color" label="Start" fallback={doc.color} />
    {#if doc.finish === 'gradient'}<Field {studio} field="endColor" label="End" fallback={end} />{/if}
  </div>
  {#if doc.finish === 'gradient'}
    {@render slider('angle', 'Angle', '°')}
    {#if doc.endColor}<button class="link" onclick={() => studio.change({ endColor: '' })}
        ><RotateCcw size={14} /> Automatic end color</button
      >{/if}
  {/if}
</section>
<section>
  <div class="row">
    <h2>Pattern</h2>
    <small>{doc.showPattern ? patterns[doc.pattern] : 'None'}</small>
  </div>
  <div class="patterns">
    <button
      title="None"
      aria-label="No pattern"
      aria-pressed={!doc.showPattern}
      onclick={() => studio.change({ showPattern: false })}><Slash size={18} /></button
    >
    {#each swatches as item}
      <button
        title={patterns[item.pattern]}
        aria-label={patterns[item.pattern]}
        aria-pressed={doc.showPattern && doc.pattern === item.pattern}
        onclick={() => studio.change({ pattern: item.pattern, showPattern: true })}
      >
        <svg viewBox="0 0 180 120" aria-hidden="true">{@html item.art}</svg>
      </button>
    {/each}
  </div>
  {#if doc.showPattern}
    {@render slider('patternOpacity', 'Opacity', '%')}
    <Field {studio} field="patternColor" label="Color" />
    <details>
      <summary>Transform pattern<ChevronDown size={16} /></summary>
      {@render slider('patternScale', 'Scale', '%')}{@render slider(
        'patternAngle',
        'Rotate',
        '°',
      )}{@render slider('patternX', 'Horizontal', '%')}{@render slider('patternY', 'Vertical', '%')}
    </details>
  {/if}
</section>
<details id="logo">
  <summary>Logo & watermark<ChevronDown size={17} /></summary>
  <Field
    {studio}
    field="style"
    label="Artwork"
    choices={{ watermark: 'Watermark', corner: 'Corner', plain: 'None' }}
  />
  {#if doc.style === 'watermark'}
    <Field {studio} field="markSide" label="Position" />
    {@render slider('watermark', 'Opacity', '%')}{@render slider('markSize', 'Scale', '%')}{@render slider(
      'markY',
      'Vertical',
      '%',
    )}{@render slider('markAngle', 'Rotation', '°')}
  {/if}
  <Field {studio} field="showLogo" label="Currency logo" />
  {#if doc.showLogo}<Field {studio} field="icon" label="Logo style" />{@render slider(
      'logoSize',
      'Logo size',
    )}{/if}
</details>
<details id="frame">
  <summary>Size & spacing<ChevronDown size={17} /></summary>
  {#if doc.height < studio.frame.cardHeight}<p>
      Height expanded to {studio.frame.cardHeight}px to fit the content.
    </p>{/if}
  <div class="row">
    <select
      aria-label="Frame preset"
      value={frames.findIndex(([w, h]) => w === doc.width && h === doc.height)}
      onchange={(e) => {
        const [width, height] = frames[Number(e.currentTarget.value)];
        studio.change({ width, height });
      }}
    >
      <option value="-1" disabled>Custom</option>
      {#each frames as [w, h], i}<option value={i}
          >{['Standard', 'Compact', 'Wide', 'Square', 'Portrait'][i]} · {w} × {h}</option
        >{/each}
    </select>
    <button
      class="icon"
      title="Lock aspect ratio"
      aria-label="Lock aspect ratio"
      aria-pressed={doc.locked}
      onclick={() => studio.change({ locked: !doc.locked })}
      >{#if doc.locked}<Lock />{:else}<LockOpen />{/if}</button
    >
  </div>
  {@render slider('width', 'Width')}{@render slider('height', 'Height')}{@render slider(
    'padding',
    'Padding',
  )}{@render slider('radius', 'Corners')}{@render slider('border', 'Outline')}
  {#if doc.border}{@render slider('edgeOpacity', 'Outline tint', '%')}{/if}
  <Field {studio} field="density" label="Spacing" />
  {#if studio.mode === 'README'}{@render slider('stackGap', 'Stack gap')}<Field
      {studio}
      field="repeatHeading"
      label="Repeat heading"
    />{/if}
</details>
<section class="compactTemplates">
  <button class="secondary wide" onclick={() => (studio.modal = 'style')}
    ><BookmarkPlus size={16} />Save as template</button
  >
</section>
