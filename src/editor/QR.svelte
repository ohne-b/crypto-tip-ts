<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import { qrSurface } from '../renderer/config';
  import ScanCheck from './ScanCheck.svelte';
  import Field from './Field.svelte';
  import type { Studio } from './studio.svelte';
  let { studio }: { studio: Studio } = $props();
  let doc = $derived(studio.doc);
  let alone = $derived(studio.mode === 'QR code');
  let visible = $derived(alone || studio.mode === 'README' || doc.qrMode !== 'off');
</script>

<ScanCheck {studio} />
{#if !alone}
  <section>
    <h2>QR code</h2>
    {#if studio.mode !== 'README'}
      <Field
        {studio}
        field="qrMode"
        label="Visibility"
        segments
        choices={{ inline: 'On card', button: 'On click', off: 'Hidden' }}
      />
    {:else}<p>README images always include a QR code.</p>{/if}
    {#if studio.mode === 'README' || doc.qrMode === 'inline'}
      <Field {studio} field="qrPosition" label="Position" />
      <Field {studio} field="qrSize" label="Size" limits={studio.frame.qrBounds} />
    {/if}
  </section>
{/if}
{#if visible}
  <section>
    <h2>Code style</h2>
    <Field {studio} field="qrPattern" label="Pattern" segments />
    <Field {studio} field="qrEyes" label="Corner shape" />
    <Field {studio} field="qrCenter" label="Center shape" />
    <Field {studio} field="qrInk" label="Ink" />
    <Field {studio} field="qrEyeColor" label="Corners" />
    <div class="pair">
      {#each ['#000000', '#FFFFFF'] as color}<button
          class="secondary"
          onclick={() => studio.change({ qrInk: color, qrEyeColor: color })}
          >{color === '#000000' ? 'Black' : 'White'}</button
        >{/each}
    </div>
    {#if qrSurface(doc, studio.current).contrast < 3}<p class="warning">
        Low contrast on this card. Test the QR code at its final size.
      </p>{/if}
  </section>
  <section>
    <div class="row">
      <h2>Background</h2>
      <button class="link" onclick={() => studio.change({ qrOpacity: doc.qrOpacity ? 0 : 100, qrBorder: 0 })}
        >{doc.qrOpacity ? 'Make transparent' : 'Make opaque'}</button
      >
    </div>
    <Field {studio} field="qrPaper" label="Color" />
    <Field {studio} field="qrOpacity" label="Opacity" unit="%" />
    <Field
      {studio}
      field="qrRadius"
      label="Corners"
      limits={alone ? undefined : [0, studio.frame.radiusLimit]}
    />
    <Field {studio} field="qrBorder" label="Border" />
    {#if doc.qrBorder}<Field {studio} field="qrBorderColor" label="Border color" />{/if}
  </section>
  <details id="scan">
    <summary>Scan settings<ChevronDown size={17} /></summary>
    <Field {studio} field="qrMargin" label="Margin" />
    <Field
      {studio}
      field="qrEcc"
      label="Error correction"
      choices={{ M: 'Medium', Q: 'Quartile', H: 'High' }}
    />
    <p>More correction can make long addresses harder to scan at small sizes.</p>
  </details>
{/if}
