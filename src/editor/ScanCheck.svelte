<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import ScanLine from '@lucide/svelte/icons/scan-line';
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import { onDestroy } from 'svelte';
  import { scanWallet, type ScanResult } from './scan';
  import type { Studio } from './studio.svelte';

  let { studio }: { studio: Studio } = $props();
  const labels = {
    match: 'Match',
    mismatch: 'Different address',
    unreadable: 'Unreadable',
    oversize: 'Too large',
    error: 'Test failed',
  };
  let target = $derived({
    config: studio.config,
    index: studio.index,
    mode: studio.mode,
    stack: studio.showStack,
  });
  let visible = $derived(
    target.mode === 'README' || target.mode === 'QR code' || target.config.qrMode !== 'off',
  );
  interface Batch {
    target: typeof target;
    total: number;
    results: ScanResult[];
  }
  let job = $state.raw<Batch>();
  // Any change to the preview invalidates the run, including late decodes.
  let active = $derived(job?.target === target ? job : undefined);
  let busy = $derived(active && active.results.length < active.total);
  let status = $derived(new Set(active?.results.map((r) => r.status)));
  let transparent = $derived(target.mode === 'QR code' && target.config.qrOpacity < 100);
  onDestroy(() => (job = undefined));

  async function start(all = false) {
    const indices = all ? studio.wallets.map((_, i) => i) : [studio.index];
    let batch: Batch = { target, total: indices.length, results: [] };
    job = batch;
    for (const index of indices) {
      const row = await scanWallet(batch.target.config, index, batch.target.mode);
      if (active !== batch) return;
      batch = { ...batch, results: [...batch.results, row] };
      job = batch;
    }
  }
</script>

{#if visible}
  <section id="test-scan" aria-label="QR scan test">
    <div class="row">
      <button class="secondary" onclick={() => start()} disabled={busy}>
        <ScanLine size={16} />Test scan
      </button>
      {#if busy}
        <button class="link" onclick={() => (job = undefined)}>Cancel</button>
      {:else if studio.wallets.length > 1}
        <button class="link" onclick={() => start(true)}>Test all {studio.wallets.length} wallets</button>
      {/if}
    </div>
    {#if active?.results.length}
      <ul aria-label="Scan results">
        {#each active.results as row}
          {@const wallet = studio.wallets[row.index]}
          <li class:warning={row.status !== 'match'}>
            {#if row.status === 'match'}<Check size={15} />{:else}<TriangleAlert size={15} />{/if}
            <span>{wallet.symbol} · {wallet.network}</span>
            {#if row.size}<small>{row.size} px</small>{/if}
            <strong>{labels[row.status]}</strong>
          </li>
        {/each}
      </ul>
    {/if}
    <p role="status" class:warning={active && !busy && (status.size !== 1 || !status.has('match'))}>
      {#if busy && active}
        Reading {active.results.length + 1} of {active.total}…
      {:else if !active}
        Compare the {studio.demo ? 'sample ' : ''}QR code with the full address on this device.
      {:else if status.has('mismatch')}
        Decoded text differs from the address. Do not publish this code.
      {:else if status.has('oversize')}
        The image is too large to test. Try a smaller card.
      {:else if status.has('error')}
        The browser couldn’t test this image. Try again or scan it with a phone.
      {:else if status.has('unreadable')}
        Try a larger code or a solid background with more contrast.
      {:else}
        {studio.demo ? 'Sample' : 'Full'}
        {active.total === 1 ? 'address matched.' : 'addresses matched.'}
        {#if active.results.some((row) => row.dense)}The code is dense.
        {/if}
        {#if transparent}
          Tested on the preview background. Scan again on the final background.
        {:else}
          Test with a phone at the final size.
        {/if}
      {/if}
    </p>
  </section>
{/if}

<style>
  #test-scan {
    gap: 10px;
  }
  p,
  li,
  small {
    font-size: 12px;
  }
  ul {
    padding: 0;
    margin: 0;
    max-height: 168px;
    overflow: auto;
  }
  li {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 0;
  }
  li:not(.warning) :global(svg) {
    color: var(--selected);
  }
  span {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  strong {
    font-weight: 620;
  }
</style>
