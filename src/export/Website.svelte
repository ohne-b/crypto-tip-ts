<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import Download from '@lucide/svelte/icons/download';
  import { untrack } from 'svelte';
  import Code from './Code.svelte';
  import PublishedURL from './PublishedURL.svelte';
  import { embedCode, standaloneReact } from './embed';
  import { download, type Output, portable, singlePage } from './files';

  let {
    out,
    base = $bindable(),
    button = $bindable(),
    language = $bindable(),
    label,
  }: {
    out: Extract<Output, { kind: 'web' }>;
    base: string;
    button: boolean;
    language: 'React' | 'HTML';
    label: string;
  } = $props();

  const languages = ['HTML', 'React'] as const;
  let hosted = $state(untrack(() => !!out.hosted));
  let error = $state('');
  let component = $derived(button ? 'TipButton' : 'TipCard');
  let snippet = $derived(embedCode(out, base, language, button ? 'Tip button' : 'Card', label));

  async function save(kind: 'js' | 'html' | 'jsx') {
    error = '';
    const snapshot = out;
    const options = { button, component, label };
    try {
      const { default: runtime } = await import('virtual:widget');
      if (kind === 'html') download('tip.html', 'text/html', singlePage(snapshot, runtime));
      else if (kind === 'jsx')
        download(
          options.component + '.jsx',
          'text/jsx',
          standaloneReact(snapshot, runtime, options.button, options.label),
        );
      else download('tip-ts.js', 'text/javascript', portable(snapshot.config, runtime));
    } catch (e) {
      error = e instanceof Error ? e.message : 'Download failed.';
    }
  }
</script>

<div class="settings">
  <label class="field"
    >Display
    <select bind:value={button}>
      <option value={false}>Card</option>
      <option value={true}>Tip button</option>
    </select>
  </label>
  <div class="seg" role="group" aria-label="Code format">
    {#each languages as item}
      <button aria-pressed={language === item} onclick={() => (language = item)}>{item}</button>
    {/each}
  </div>
</div>
<PublishedURL bind:base />
{#if snippet}
  {#if out.link.length > 4000}<p class="warning">
      Long embed URL. Test it on your published site or use a standalone file.
    </p>{/if}
  {#if language === 'React'}
    <p>
      Save as <strong>{component}.jsx</strong> and import the component into your page.
      {#if button}Use React 19 or newer.{/if}
    </p>
  {:else}
    <p>Paste this HTML where the {button ? 'button' : 'card'} should appear. Your site must allow iframes.</p>
  {/if}
  <Code code={snippet} action={'Copy ' + language} rows={4}>
    {#if language === 'React'}
      <button class="secondary" onclick={() => download(component + '.jsx', 'text/jsx', snippet)}>
        <Download size={16} />Save JSX
      </button>
    {/if}
  </Code>
{:else if !base}
  <p>Enter a published editor URL for a short snippet, or download a standalone file below.</p>
{/if}
{#if language === 'React'}
  <p>
    The standalone component includes the artwork and runtime in one file. Import <strong
      >{component}.jsx</strong
    >
    directly.
    {#if button && !snippet}Use React 19 or newer.{/if}
  </p>
  <button class={snippet ? 'secondary wide' : 'primary wide'} onclick={() => save('jsx')}
    ><Download size={16} />Save standalone JSX</button
  >
{/if}
<button class={snippet || language === 'React' ? 'link wide' : 'primary wide'} onclick={() => save('html')}
  ><Download size={16} />Save standalone HTML</button
>
{#if error}<p role="alert">{error}</p>{/if}
<details>
  <summary>Web component<ChevronDown size={16} /></summary>
  <div class="advanced">
    <label class="row"
      >Script
      <select bind:value={hosted}>
        <option value={true}>Hosted</option>
        <option value={false}>Self-hosted</option>
      </select>
    </label>
    {#if hosted}
      <p>Load the script once per page. Place each custom element where it should appear.</p>
    {:else}
      <p>Save tip-ts.js beside your HTML file. The script includes the selected logos.</p>
    {/if}
    {#if !hosted || out.hosted}
      <Code
        code={hosted ? out.hosted : out.html}
        label={snippet ? 'Web component code' : 'Export code'}
        action="Copy snippet"
        rows={3}
      >
        {#if !hosted}<button class="secondary" onclick={() => save('js')}
            ><Download size={16} />Save JS</button
          >{/if}
      </Code>
    {:else}
      <p>Enter a published editor URL above to use the hosted script.</p>
    {/if}
  </div>
</details>

<style>
  .settings {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(120px, 42%);
    align-items: center;
    gap: 12px;
  }
  .field {
    flex-direction: row;
    align-items: center;
    min-width: 0;
    gap: 12px;
  }
  select {
    flex: 1;
    min-width: 0;
  }
  details {
    border-top: 1px solid var(--line);
    padding-top: 12px;
  }
  .advanced {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  @media (max-width: 430px) {
    .settings {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
