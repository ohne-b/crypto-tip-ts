<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import Field from './Field.svelte';
  import type { Studio } from './studio.svelte';
  let { studio }: { studio: Studio } = $props();
  let doc = $derived(studio.doc);
</script>

{#if studio.mode === 'Button'}
  <section><Field {studio} field="buttonLabel" label="Tip button label" limit={48} /></section>
{/if}
<section>
  <div class="row">
    <h2>Text</h2>
    <button class="link" onclick={() => studio.change({ showTitle: !doc.showTitle })}
      >{doc.showTitle ? 'Hide heading' : 'Show heading'}</button
    >
  </div>
  {#if doc.showTitle}<Field {studio} field="title" label="Heading" />{/if}
  <Field {studio} field="subtitle" label="Description" limit={140} />
  <Field
    {studio}
    field="typeface"
    label="Typeface"
    choices={{ sans: 'Sans serif', serif: 'Serif', mono: 'Mono' }}
  />
  <Field {studio} field="align" label="Alignment" segments />
  <details id="type">
    <summary>Type sizes<ChevronDown size={16} /></summary>
    <Field {studio} field="titleSize" label="Heading" /><Field
      {studio}
      field="subtitleSize"
      label="Description"
    /><Field {studio} field="assetSize" label="Currency" /><Field {studio} field="addrSize" label="Address" />
  </details>
</section>
<section>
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
