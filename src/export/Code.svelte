<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import Copy from '@lucide/svelte/icons/copy';
  import { type Snippet, onDestroy } from 'svelte';
  import { clipboard } from '../renderer/config';

  let {
    code,
    action,
    label = 'Export code',
    rows = 2,
    children,
  }: { code: string; action: string; label?: string; rows?: number; children?: Snippet } = $props();

  let field: HTMLTextAreaElement;
  let feedback = $state<'idle' | 'copied' | 'manual'>('idle');
  let reset: ReturnType<typeof setTimeout>;
  $effect(() => {
    if (code) feedback = 'idle';
  });
  onDestroy(() => clearTimeout(reset));

  async function copy() {
    const value = code;
    const ok = await clipboard(value, field.closest('dialog') ?? undefined);
    if (!field?.isConnected || value !== code) return;
    clearTimeout(reset);
    if (ok) {
      feedback = 'copied';
      reset = setTimeout(() => (feedback = 'idle'), 1600);
    } else {
      field.focus();
      field.select();
      feedback = 'manual';
    }
  }
</script>

<textarea
  spellcheck="false"
  aria-label={label}
  {rows}
  readonly
  bind:this={field}
  value={code}
  onfocus={(e) => e.currentTarget.select()}
></textarea>
{#if feedback === 'manual'}<p role="alert">Clipboard unavailable. Copy the highlighted text manually.</p>{/if}
<div class="pair">
  {@render children?.()}
  <button class="primary" disabled={!code} onclick={copy} aria-live="polite">
    {#if feedback === 'copied'}<Check size={16} />Copied{:else}<Copy size={16} />{action}{/if}
  </button>
</div>

<style>
  textarea {
    font:
      12px / 1.5 ui-monospace,
      Consolas,
      monospace;
    overflow-wrap: anywhere;
    word-break: break-all;
    resize: vertical;
  }
</style>
