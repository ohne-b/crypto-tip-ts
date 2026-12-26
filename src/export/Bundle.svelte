<script lang="ts">
  import Download from '@lucide/svelte/icons/download';
  import { onDestroy } from 'svelte';
  import type { Studio } from '../editor/studio.svelte';
  import type { BundlePart } from './bundle';
  import { download } from './files';

  let { studio }: { studio: Studio } = $props();
  const options = [
    ['page', 'Standalone card', 'Open index.html in any browser, even offline.'],
    ['readme', 'README image', 'Markdown and one SVG with every wallet.'],
    ['qr', 'QR codes', 'One SVG per wallet and a text file with networks, addresses and memos.'],
    ['embeds', 'Self-hosted widgets', 'Card and button HTML snippets with a shared tip-ts.js.'],
  ] as const;
  let selected = $state<BundlePart[]>(['page', 'readme', 'qr']);
  let busy = $state(false);
  let error = $state('');
  const controller = new AbortController();
  onDestroy(() => controller.abort());

  async function save() {
    const draft = studio.doc;
    const parts = [...selected];
    busy = true;
    error = '';
    try {
      const { buildBundle } = await import('./bundle');
      const { filename, blob } = await buildBundle(draft, parts, controller.signal);
      if (!controller.signal.aborted) download(filename, blob.type, blob);
    } catch (e) {
      if (!controller.signal.aborted) error = e instanceof Error ? e.message : 'Could not create ZIP file.';
    } finally {
      busy = false;
    }
  }
</script>

<fieldset disabled={busy}>
  <legend>Include in ZIP</legend>
  {#each options as [key, title, description]}
    <label class="check">
      <input type="checkbox" value={key} bind:group={selected} aria-label={title} />
      <span>{title}<small>{description}</small></span>
    </label>
  {/each}
</fieldset>
{#if selected.includes('readme')}
  <label class="check">
    <input
      type="checkbox"
      checked={studio.doc.mdAddresses}
      onchange={(e) => studio.change({ mdAddresses: e.currentTarget.checked })}
      disabled={busy}
    />
    Include copyable addresses in Markdown
  </label>
{/if}
{#if error}<p role="alert">{error}</p>{/if}
<button class="primary wide" disabled={busy || !selected.length} onclick={save} aria-live="polite">
  <Download size={16} />{busy ? 'Preparing ZIP…' : 'Save ZIP'}
</button>

<style>
  fieldset {
    padding: 0;
    margin: 0;
    min-width: 0;
    border: 0;
  }
  legend {
    font-weight: 650;
    padding: 0 0 6px;
  }
  fieldset label {
    gap: 12px;
    align-items: flex-start;
    padding: 11px 0;
    border-top: 1px solid var(--line);
    font-weight: 620;
  }
  fieldset input {
    flex-shrink: 0;
    margin-top: 2px;
  }
  small {
    display: block;
    margin-top: 2px;
    font-weight: 480;
    color: var(--sub);
  }
</style>
