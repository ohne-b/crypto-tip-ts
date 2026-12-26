<script lang="ts">
  import Download from '@lucide/svelte/icons/download';
  import { qrSurface } from '../renderer/config';
  import type { Studio } from '../editor/studio.svelte';
  import { svgSource } from '../editor/svg-source';
  import Code from './Code.svelte';
  import { download, type Output, pngDownload, pngScales } from './files';

  let { out, studio }: { out: Exclude<Output, { kind: 'web' }>; studio: Studio } = $props();
  let scales = $derived(pngScales(out));
  let preferred = $state(2);
  let scale = $derived(Math.min(preferred, scales.at(-1) ?? 0));
  let busy = $state(false);
  let error = $state('');
  let transparent = $derived(out.kind === 'qr' && studio.doc.qrOpacity < 100);
  let low = $derived(
    !transparent && (out.kind === 'qr' ? [out.w] : out.ws).some((w) => qrSurface(studio.doc, w).contrast < 3),
  );

  async function savePNG() {
    busy = true;
    error = '';
    try {
      await pngDownload(out, scale);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not create PNG.';
    } finally {
      busy = false;
    }
  }
</script>

{#snippet svg(primary = false)}
  <button
    class={primary ? 'primary' : 'secondary'}
    onclick={() => download(out.filename, 'image/svg+xml', out.svg)}
  >
    <Download size={16} />Save SVG
  </button>
{/snippet}

<div class="imagePreview" class:qr={out.kind === 'qr'} class:inverted={out.kind === 'qr' && out.inverted}>
  <img alt="Export preview" {@attach svgSource(out.svg)} />
</div>
{#if low}
  <p class="warning">Low QR contrast. Check the code at its final size.</p>
{:else if out.kind === 'svg' && out.dense}
  <p class="warning">Dense QR code. Check it at display size.</p>
{/if}
{#if out.kind === 'svg'}
  <p>Save <strong>{out.filename}</strong> beside your README and paste this Markdown.</p>
  <label class="check">
    <input
      type="checkbox"
      checked={studio.doc.mdAddresses}
      onchange={(e) => studio.change({ mdAddresses: e.currentTarget.checked })}
    />
    Include copyable addresses
  </label>
  <Code code={out.markdown} action="Copy Markdown">
    {@render svg()}
  </Code>
{:else}
  <p>
    This QR contains only the address. Display the network{out.w.memo ? ' and memo or tag' : ''} beside it.
    {#if transparent}Test the code on its final background.{/if}
  </p>
  {@render svg(true)}
{/if}
{#if error}<p role="alert">{error}</p>{/if}
{#if scales.length}
  <div class="pair">
    <select
      aria-label="PNG resolution"
      value={scale}
      onchange={(e) => (preferred = Number(e.currentTarget.value))}
    >
      {#each scales as n}<option value={n}>{n}× · {n * out.width} × {n * out.height} px</option>{/each}
    </select>
    <button class="secondary" disabled={busy} onclick={savePNG} aria-live="polite">
      <Download size={16} />{busy ? 'Rendering…' : 'Save PNG'}
    </button>
  </div>
{:else}
  <p>This image is too tall for a PNG. Choose one wallet or save as SVG.</p>
{/if}

<style>
  p {
    overflow-wrap: anywhere;
  }
  .imagePreview {
    max-height: min(220px, 26dvh);
    overflow: auto;
  }
  .imagePreview:not(.qr) img {
    width: min(236px, 100%);
  }
  select {
    flex-grow: 1.3;
    font-variant-numeric: tabular-nums;
  }
</style>
