<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import Copy from '@lucide/svelte/icons/copy';
  import Download from '@lucide/svelte/icons/download';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import { tipBadge } from './badge';
  import { clipboard, shorten, coin } from '../renderer/config';
  import type { Studio } from '../editor/studio.svelte';
  import { outputData, download, normalizeBase, pngDownload, portable, singlePage } from './files';
  let { studio }: { studio: Studio } = $props();
  const tabs = ['Website', 'README', 'QR code', 'Link'] as const;
  type Tab = (typeof tabs)[number];
  let tab = $state<Tab>('Website');
  let target = $state<number | 'all'>(0);
  let button = $state(false);
  let badge = $state(false);
  let hosted = $state(location.protocol !== 'file:');
  let scale = $state(2);
  let base = $state(normalizeBase(new URL('./', location.href).href));
  let message = $state('');
  let copied = $state(false);
  let code = $state<HTMLTextAreaElement>();
  let reset: ReturnType<typeof setTimeout>;
  let local = $derived(
    location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname),
  );
  let out = $derived(
    outputData(
      studio.doc,
      tab === 'Link'
        ? 'link'
        : tab === 'README'
          ? 'svg'
          : tab === 'QR code'
            ? 'qr'
            : button
              ? 'button'
              : 'web',
      target,
      base,
    ),
  );
  let badgeArt = $derived(
    out.kind === 'web' && tab === 'Link' && badge ? tipBadge(out.config, studio.doc.buttonLabel) : '',
  );
  let snippet = $derived(
    out.kind === 'web'
      ? tab === 'Link'
        ? badge && out.link
          ? '[![Leave a tip](./tip-badge.svg)](' + out.link + ')'
          : out.link
        : hosted
          ? out.hosted
          : out.html
      : out.kind === 'svg'
        ? out.markdown
        : '',
  );
  $effect(() => {
    if (snippet) copied = false;
  });
  function select(next: Tab) {
    tab = next;
    target =
      tab === 'README' && studio.stacked ? 'all' : tab === 'Website' || tab === 'Link' ? 0 : studio.index;
    copied = false;
    message = '';
  }
  import { onMount } from 'svelte';
  onMount(() => {
    button = studio.mode === 'Button';
    select(studio.mode === 'README' || studio.mode === 'QR code' ? studio.mode : 'Website');
  });
  async function copy() {
    if (!code) return;
    if (await clipboard(snippet, code.closest('dialog') ?? undefined)) {
      copied = true;
      clearTimeout(reset);
      reset = setTimeout(() => (copied = false), 1600);
    } else {
      code.select();
      message = 'Select and copy the highlighted text manually.';
    }
  }
  async function file(kind: 'js' | 'html' | 'png' | 'svg') {
    message = '';
    try {
      if (out.kind === 'web') {
        const snapshot = out;
        const { default: source } = await import('virtual:widget');
        if (kind === 'html') download('tip.html', 'text/html', singlePage(snapshot, source));
        else download('tip-ts.js', 'text/javascript', portable(snapshot.config, source));
      } else if (kind === 'svg') download(out.filename, 'image/svg+xml', out.svg);
      else await pngDownload(out, scale);
    } catch (e) {
      message = e instanceof Error ? e.message : 'Download failed.';
    }
  }
</script>

<div class="seg formats">
  {#each tabs as item}<button aria-pressed={tab === item} onclick={() => select(item)}>{item}</button>{/each}
</div>
{#if studio.wallets.length > 1}
  <label class="row"
    >{out.kind === 'web' ? 'Opens first' : 'Wallet'}
    <select aria-label="Export wallet" bind:value={target}>
      {#each studio.wallets as w, i}<option value={i}
          >{w.symbol} · {w.network} · {shorten(w.address, { addressChars: 5 })}</option
        >{/each}
      {#if tab === 'README'}<option value="all">Stack all wallets</option>{/if}
    </select>
  </label>
{:else}
  <div class="assetName">
    <span class="token">{@html coin(out.w)}</span><span
      >{out.w.symbol} · {out.w.network}<small>{shorten(out.w.address, { addressChars: 9 })}</small></span
    >
  </div>
{/if}
{#if out.kind === 'web'}
  {#if tab === 'Website'}
    <div class="pair">
      <label class="field"
        >Display<select bind:value={button}
          ><option value={false}>Card</option><option value={true}>Tip button</option></select
        ></label
      >
      <label class="field"
        >Script<select bind:value={hosted}
          ><option value={true}>Hosted</option><option value={false}>Self-hosted</option></select
        ></label
      >
    </div>
    {#if hosted}
      <p>
        Paste this HTML where the {button ? 'button' : 'card'} should appear. Load the script once per page.
      </p>
    {:else}
      <p>
        Save tip-ts.js beside your HTML file. Paste this snippet where you want the {button
          ? 'button'
          : 'card'}.
      </p>
    {/if}
  {:else}
    <div class="seg">
      <button aria-pressed={!badge} onclick={() => (badge = false)}>Share link</button><button
        aria-pressed={badge}
        onclick={() => (badge = true)}>README badge</button
      >
    </div>
    {#if badge}
      <img
        style="align-self:center"
        alt="Tip badge"
        src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(badgeArt)}
      />
      <label class="field"
        >Badge label<input
          maxlength="48"
          value={studio.doc.buttonLabel}
          oninput={(e) => studio.change({ buttonLabel: e.currentTarget.value }, 'buttonLabel')}
        /></label
      >
      <p>Save tip-badge.svg beside your README. The Markdown opens your interactive card.</p>
    {/if}
    <p>Anyone with the link can read all public addresses and memos.</p>
  {/if}
  {#if hosted || tab === 'Link'}
    {#if local || tab === 'Link'}<label class="field"
        >Published editor URL<input type="url" bind:value={base} /></label
      >{/if}
    {#if !snippet}<p role="alert">Enter an HTTPS editor URL without query parameters.</p>
    {:else if /^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(base)}<p class="warning">
        This URL only works locally. Use a public deployment before sharing.
      </p>
    {:else if tab === 'Link' && snippet.length > 4000}<p class="warning">
        This link is long. Test it before sharing.
      </p>{/if}
  {/if}
{:else}
  <div class="imagePreview" class:qr={out.kind === 'qr'} class:inverted={out.kind === 'qr' && out.inverted}>
    <img alt="Export preview" src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(out.svg)} />
  </div>
  {#if out.kind === 'svg'}
    <p>Save <strong>{out.filename}</strong> beside your README and paste the Markdown below.</p>
    <label class="check"
      ><input
        type="checkbox"
        checked={studio.doc.mdAddresses}
        onchange={(e) => studio.change({ mdAddresses: e.currentTarget.checked })}
      />Include copyable addresses</label
    >
    {#if out.dense}<p class="warning">Dense QR code. Check it at display size.</p>{/if}
  {:else}<p>This code contains the address only. Show the network and any memo separately.</p>{/if}
{/if}
{#if out.kind !== 'qr'}
  <textarea
    spellcheck="false"
    aria-label="Export code"
    rows={tab === 'Website' ? 4 : 2}
    readonly
    bind:this={code}
    value={snippet}
    onfocus={(e) => e.currentTarget.select()}
  ></textarea>
{/if}
<p>Verify the address, network and any required memo before publishing.</p>
{#if message}<p role="alert">{message}</p>{/if}
<div class="pair">
  {#if out.kind === 'web' && tab === 'Website' && !hosted}<button class="secondary" onclick={() => file('js')}
      ><Download size={16} />Save JS</button
    >{/if}
  {#if tab === 'Link' && badge}<button
      class="secondary"
      onclick={() => download('tip-badge.svg', 'image/svg+xml', badgeArt)}
      ><Download size={16} />Save badge</button
    >{:else if tab === 'Link' && snippet}<a class="secondary" target="_blank" rel="noreferrer" href={snippet}
      >Open link<ExternalLink size={16} /></a
    >{/if}
  {#if out.kind !== 'web'}<button
      class={out.kind === 'qr' ? 'primary' : 'secondary'}
      onclick={() => file('svg')}><Download size={16} />Save SVG</button
    >{/if}
  {#if out.kind !== 'qr'}<button class="primary" disabled={!snippet} onclick={copy}
      >{#if copied}<Check size={16} />Copied{:else}<Copy size={16} />Copy {tab === 'README' ||
        (tab === 'Link' && badge)
          ? 'Markdown'
          : tab === 'Link'
            ? 'link'
            : 'HTML'}{/if}</button
    >{/if}
</div>
{#if out.kind === 'web' && tab === 'Website'}
  <button class="link wide" onclick={() => file('html')}><Download size={16} />Save standalone HTML</button>
{:else if out.kind !== 'web'}
  <div class="pair">
    <select aria-label="PNG resolution" bind:value={scale}
      >{#each [1, 2, 3] as n}<option value={n}>{n}× · {n * out.width}px</option>{/each}</select
    >
    <button class="secondary" onclick={() => file('png')}><Download size={16} />Save PNG</button>
  </div>
{/if}
