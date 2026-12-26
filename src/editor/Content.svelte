<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import { theme } from '../renderer/config';
  import { triggerStyle } from '../renderer/trigger';
  import Field from './Field.svelte';
  import type { Studio } from './studio.svelte';
  let { studio }: { studio: Studio } = $props();
  let doc = $derived(studio.doc);
  const fonts = { sans: 'Sans serif', serif: 'Serif', mono: 'Mono' };
  let trigger = $derived(triggerStyle(studio.config, studio.index));
</script>

{#if studio.mode === 'Button'}
  <section id="trigger">
    <h2>Website button</h2>
    <Field {studio} field="buttonLabel" label="Tip button label" limit={48} />
    <Field {studio} field="triggerIcon" label="Icon" segments />
    <Field {studio} field="triggerShape" label="Shape" />
    <Field {studio} field="triggerSize" label="Size" segments />
    <Field {studio} field="triggerColor" label="Button" fallback={theme(doc, studio.current).start} />
    <div class="row">
      <small>{doc.triggerColor ? 'Solid button color' : 'Uses the card background'}</small><small
        >{trigger.fontSize} text</small
      >
    </div>
  </section>
{/if}
<section id="text">
  <div class="row">
    <h2>Text</h2>
    <button class="link" onclick={() => studio.change({ showTitle: !doc.showTitle })}
      >{doc.showTitle ? 'Hide heading' : 'Show heading'}</button
    >
  </div>
  {#if doc.showTitle}<Field {studio} field="title" label="Heading" />{/if}
  <Field {studio} field="subtitle" label="Description" limit={140} />
  {#if doc.showTitle}
    <Field {studio} field="typeface" label="Heading font" choices={fonts} />
    <Field
      {studio}
      field="titleCase"
      label="Case"
      segments
      choices={{ normal: 'Original', upper: 'UPPER', lower: 'lower' }}
    />
  {/if}
  <Field {studio} field="bodyTypeface" label="Body font" choices={{ ...fonts, inherit: 'Match heading' }} />
  <Field {studio} field="align" label="Alignment" segments />
  <details id="type">
    <summary>Type sizes & tracking<ChevronDown size={16} /></summary>
    {#if doc.showTitle}
      <Field {studio} field="titleSize" label="Heading" unit="px" />
      <Field {studio} field="titleSpacing" label="Tracking" unit="%" />
    {/if}
    <Field {studio} field="subtitleSize" label="Description" /><Field
      {studio}
      field="assetSize"
      label="Currency"
    /><Field {studio} field="addrSize" label="Address" />
  </details>
</section>
<section id="address">
  <h2>Address</h2>
  <Field {studio} field="addressMode" label="Show" choices={{ short: 'Shortened', full: 'Full address' }} />
  {#if doc.addressMode === 'short'}<Field {studio} field="addressChars" label="Each end" />{/if}
  <p>Copying or scanning always gives the full address.</p>
  {#if studio.mode === 'README'}<Field
      {studio}
      field="mdAddresses"
      label="Include addresses in Markdown"
    />{/if}
</section>
{#if studio.mode !== 'README'}
  <details id="copy" open>
    <summary>Copy button<ChevronDown size={17} /></summary>
    <Field
      {studio}
      field="copyPosition"
      label="Position"
      choices={{ inline: 'Beside address', below: 'Below address', bottom: 'Bottom' }}
    />
    {#if doc.copyPosition !== 'inline'}
      <Field {studio} field="copyIconOnly" label="Icon only" />
      {#if !doc.copyIconOnly}
        <Field {studio} field="copy" label="Label" limit={32} />
        <Field {studio} field="buttonWidth" label="Width" />
      {/if}
      <Field {studio} field="copyAlign" label="Alignment" />
    {/if}
    <Field
      {studio}
      field="buttonStyle"
      label="Style"
      choices={{ filled: 'Filled', outline: 'Outline', soft: 'Tinted', clear: 'Clear' }}
    />
    <Field {studio} field="buttonShape" label="Shape" />
    <Field {studio} field="copySize" label="Size" />
    <Field {studio} field="copyOpacity" label="Opacity" unit="%" />
  </details>
{/if}
