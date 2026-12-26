<script lang="ts">
  import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import { textContrast, theme } from '../renderer/config';
  import Field from './Field.svelte';
  import { palette, palettes } from './palettes';
  import type { Studio } from './studio.svelte';
  let { studio }: { studio: Studio } = $props();
  let doc = $derived(studio.doc);
  let fill = $derived(theme(doc, studio.current));
  let end = $derived(theme({ ...doc, endColor: '' }).end.toUpperCase());
  let contrast = $derived(textContrast(fill));
  let lowText = $derived(contrast.ink < 4.5 || (doc.showTitle && contrast.title < 3));
  let manual = $derived(!!(doc.textColor || doc.titleColor || doc.accentColor));
</script>

<section id="background">
  <div class="row">
    <h2>Background</h2>
    <Field
      {studio}
      field="finish"
      label="Fill"
      segments
      choices={{ solid: 'Solid', gradient: 'Linear', radial: 'Radial' }}
    />
  </div>
  {#if studio.current.color}
    <div class="row">
      <small>{studio.current.symbol} has its own background</small><button
        class="link"
        onclick={() =>
          studio.change({
            wallets: doc.wallets.map((w, i) => (studio.index === i ? { ...w, color: undefined } : w)),
          })}>Use card color</button
      >
    </div>
  {/if}
  <div class="pair stops">
    <Field {studio} field="color" label="Start" compact />
    {#if doc.finish !== 'solid'}
      <button
        class="icon swap"
        title="Swap colors"
        aria-label="Swap colors"
        onclick={() => studio.change({ color: doc.endColor || end, endColor: doc.color })}
        ><ArrowLeftRight /></button
      >
      <Field {studio} field="endColor" label="End" fallback={end} compact />
    {/if}
  </div>
  {#if doc.finish === 'gradient'}
    <Field {studio} field="angle" label="Angle" unit="°" />
  {:else if doc.finish === 'radial'}
    <Field {studio} field="radialX" label="Center X" unit="%" />
    <Field {studio} field="radialY" label="Center Y" unit="%" />
  {/if}
  {#if doc.finish !== 'solid' && doc.endColor}
    {#if !studio.current.color && fill.end.toUpperCase() !== doc.endColor}
      <small
        >The gradient stops at {fill.end.toUpperCase()} for readability. Set a text color to use the exact end color.</small
      >
    {/if}
    <button class="link" onclick={() => studio.change({ endColor: '' })}
      ><RotateCcw size={14} />Automatic end color</button
    >
  {/if}
  <div class="palette" role="group" aria-label="Color palettes">
    {#each palettes as item}
      <button
        aria-label={item[0] + ' palette'}
        title={item[0] + ' · Apply to card, text and QR code'}
        aria-pressed={doc.color === item[1] && doc.endColor === item[2] && doc.textColor === item[3]}
        style:background={'linear-gradient(135deg,' + item[1] + ',' + item[2] + ')'}
        onclick={() => studio.change(palette(item))}
      ></button>
    {/each}
  </div>
</section>
<details id="ink">
  <summary
    >Text &amp; accents <span class="swatches">
      {#each [fill.title, fill.ink, fill.accent] as color}<span style:background={color}></span>{/each}
    </span><ChevronDown size={16} /></summary
  >
  <Field {studio} field="textColor" label="Text" fallback={fill.ink} />
  <Field {studio} field="titleColor" label="Heading" fallback={fill.title} />
  <Field {studio} field="accentColor" label="Actions" fallback={fill.accent} />
  <div class="row">
    <small class:warning={lowText}
      >Text {contrast.ink.toFixed(1)}∶1 {#if doc.showTitle}
        · Heading {contrast.title.toFixed(1)}∶1{/if}</small
    >
    {#if manual}<button
        class="link"
        onclick={() => studio.change({ textColor: '', accentColor: '', titleColor: '' })}>Reset all</button
      >{/if}
  </div>
  <small>Estimated against the fill. Patterns and watermarks can change contrast.</small>
</details>
{#if manual && lowText}
  <p class="warning contrast">
    Low text contrast on {studio.current.symbol}. Adjust text colors or the background.
  </p>
{/if}

<style>
  .stops {
    gap: 4px;
  }
  .stops .swap {
    flex: none;
    color: var(--mute);
    width: 29px;
  }
  .stops .swap :global(svg) {
    width: 15px;
  }
  .palette {
    display: grid;
    grid-template-columns: repeat(10, 1fr);
    gap: 7px;
  }
  .palette button {
    aspect-ratio: 1;
    border-radius: 50%;
    border: 1px solid #13151b17;
    min-height: 20px;
  }
  .palette button:hover,
  .palette button[aria-pressed='true'] {
    outline: 1.5px solid var(--selected);
    outline-offset: 2px;
  }
  .swatches {
    display: flex;
    margin-left: auto;
    margin-right: 12px;
  }
  .swatches span {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 1px solid var(--surface);
    margin-left: -3px;
    box-shadow: 0 0 0 1px var(--line);
  }
  .contrast {
    padding: 10px var(--inset);
    border-bottom: 1px solid var(--line);
  }
  details > small {
    display: block;
  }
</style>
