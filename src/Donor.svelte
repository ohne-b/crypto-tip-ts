<script lang="ts">
  import Copy from '@lucide/svelte/icons/copy';
  import Check from '@lucide/svelte/icons/check';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import { onMount, untrack } from 'svelte';
  import { clipboard, unpack } from './renderer/config';
  import { TipCard } from './widget/card';

  let { data }: { data: string } = $props();
  function decode(value: string) {
    try {
      const result = unpack(value);
      if (!result.wallets.some((w) => w.address.includes('-not-a-wallet-'))) return result;
    } catch {}
    return null;
  }

  const config = untrack(() => decode(data));
  let host = $state<HTMLDivElement>();
  let index = $state(0);
  let current = $derived(config?.wallets[index]);
  let copied = $state('');
  let error = $state('');
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout>;
  onMount(() => {
    if (!config || !host) return;
    const card = new TipCard();
    card.config = config;
    host.replaceChildren(card);
    card.addEventListener('coinchange', () => {
      index = card.index;
      attempt++;
      copied = error = '';
    });
    return () => {
      attempt++;
      clearTimeout(timer);
    };
  });
  async function copy(label: string, value: string) {
    const id = ++attempt;
    const success = await clipboard(value);
    if (id !== attempt) return;
    clearTimeout(timer);
    copied = success ? label : '';
    error = success ? '' : 'Select the full value above and copy it manually.';
    timer = setTimeout(() => (copied = ''), 2400);
  }
</script>

<svelte:head><title>{config?.title ?? 'Invalid donation link'} · tip-ts</title></svelte:head>

{#snippet detail(label: string, value: string)}
  <div class="detail">
    <strong>{label}</strong>
    <button aria-label={'Copy full ' + label} onclick={() => copy(label, value)}>
      {#if copied === label}<Check size={15} />Copied{:else}<Copy size={15} />Copy{/if}
    </button>
    <code dir="ltr">{value}</code>
  </div>
{/snippet}

<main class="donor">
  {#if config && current}
    <div class="receipt" style:max-width={config.width + 'px'}>
      <h1 class="sr">{config.showTitle ? config.title : 'Tip card'}</h1>
      <div bind:this={host}></div>
      <details open={!!current.memo}>
        <summary
          ><span>Receiving details</span><span class="network">{current.symbol} · {current.network}</span
          ><ChevronDown size={16} /></summary
        >
        {@render detail('address', current.address)}
        {#if current.memo}
          {@render detail('memo or tag', current.memo)}
          <p>Include this memo or tag separately. The QR code contains only the address.</p>
        {/if}
        {#if error}<p role="alert">{error}</p>{/if}
        <span class="sr" role="status">{copied ? copied + ' copied' : ''}</span>
      </details>
    </div>
  {:else}
    <div class="invalid">
      <h1>This donation link is invalid.</h1>
      <p>Ask the creator for a new link.</p>
    </div>
  {/if}
</main>

<style>
  .donor {
    --selected: #ffcc45;
    --sub: #c0c5d0;
    display: grid;
    padding: clamp(14px, 4vw, 36px);
    grid-template-columns: minmax(0, 1fr);
    place-items: center;
    min-height: 100dvh;
    color: #fff;
    background: #17191e;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .receipt {
    min-width: 0;
    width: 100%;
  }
  details {
    border: 1px solid #ffffff20;
    border-radius: 12px;
    margin-top: 16px;
    padding: 0 16px;
    background: #ffffff04;
  }
  details[open] {
    padding-bottom: 16px;
  }
  summary {
    color: #ebecf1;
    min-height: 48px;
    gap: 12px;
  }
  summary span:first-child {
    flex-shrink: 0;
  }
  summary :global(svg) {
    color: var(--sub);
  }
  .network {
    margin-left: auto;
    text-align: right;
    font-size: 12px;
    color: var(--sub);
    overflow-wrap: anywhere;
  }
  .detail {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 5px 12px;
    border-top: 1px solid #ffffff1a;
    padding-top: 10px;
    margin-top: 8px;
  }
  .detail strong {
    text-transform: capitalize;
  }
  button {
    min-height: 32px;
    color: #c4c9d4;
    font-size: 13px;
  }
  button:hover {
    color: white;
  }
  code {
    grid-column: span 2;
    display: block;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    user-select: all;
    font:
      14px/1.6 ui-monospace,
      monospace;
  }
  .invalid {
    text-align: center;
  }
  p {
    color: var(--sub);
  }
  .invalid p {
    margin-top: 8px;
  }
</style>
