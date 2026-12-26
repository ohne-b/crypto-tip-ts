<script lang="ts">
  import { SvelteMap } from 'svelte/reactivity';
  import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
  import BookmarkPlus from '@lucide/svelte/icons/bookmark-plus';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Search from '@lucide/svelte/icons/search';
  import Download from '@lucide/svelte/icons/download';
  import FileUp from '@lucide/svelte/icons/file-up';
  import Star from './Star.svelte';
  import { download } from '../export/files';
  import { parseTemplate, templateFile } from './library.svelte';
  import type { Studio } from './studio.svelte';
  import { theme, coin } from '../renderer/config';
  import Art from './Art.svelte';
  let { studio }: { studio: Studio } = $props();
  let picker: HTMLInputElement = $state()!;
  let removing = $state('');
  let name = $state('');
  let search = $state('');
  let filter = $state('All');
  const active = new SvelteMap<string, number>();
  let interactive = $state(true);
  let error = $state('');
  let items = $derived(
    studio.library.items.filter(({ title, id, config }) => {
      const tags = [
        title,
        config.color,
        config.qrPattern,
        config.style,
        config.showPattern ? config.pattern : '',
      ]
        .join(' ')
        .toLowerCase();
      if (!tags.includes(search.trim().toLowerCase())) return false;
      if (filter === 'Saved') return !id;
      if (filter === 'Starred') return studio.library.starred.includes(title);
      if (filter === 'Patterned') return config.showPattern;
      if (filter === 'Light' || filter === 'Dark') return theme(config).dark === (filter === 'Dark');
      return true;
    }),
  );
  function save() {
    try {
      studio.library.save(name, studio.doc);
      studio.modal = null;
      studio.notify('Template saved');
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not save your template.';
    }
  }
  async function load(file?: File) {
    if (!file) return;
    try {
      if (file.size > 50000) throw Error('Choose a template under 50 KB.');
      const item = parseTemplate(await file.text());
      studio.library.save(item.title, item.config);
      filter = 'Saved';
      error = search = '';
    } catch (e) {
      error =
        e instanceof SyntaxError
          ? 'This file is not valid JSON.'
          : e instanceof Error
            ? e.message
            : 'Could not open this template.';
    }
    picker.value = '';
  }
  function remove(title: string) {
    if (removing !== title) {
      removing = title;
      return;
    }
    try {
      studio.library.remove(title);
      removing = '';
    } catch (e) {
      error = e instanceof Error ? e.message : 'Could not remove this template.';
    }
  }
</script>

{#if studio.modal === 'style'}
  <form
    onsubmit={(e) => {
      e.preventDefault();
      save();
    }}
  >
    <label class="field"
      >Template name<input placeholder="My template" required maxlength="36" bind:value={name} /></label
    >
    <p>Reuse the design without sharing text, addresses or memos.</p>
    <button class="primary">Save template</button>
  </form>
{:else}
  <div class="row wrap">
    <label class="search"
      ><Search size={16} /><input
        aria-label="Find a template"
        type="search"
        placeholder="Name, pattern or QR style"
        bind:value={search}
      /></label
    >
    <select aria-label="Filter templates" bind:value={filter}
      >{#each ['All', 'Starred', 'Saved', 'Light', 'Dark', 'Patterned'] as f}<option>{f}</option
        >{/each}</select
    >
    <div class="seg">
      <button aria-pressed={interactive} onclick={() => (interactive = true)}>Interactive</button>
      <button aria-pressed={!interactive} onclick={() => (interactive = false)}>README</button>
    </div>
    <input
      type="file"
      hidden
      accept=".json,application/json"
      bind:this={picker}
      onchange={() => load(picker.files?.[0])}
    />
    <button class="secondary" onclick={() => picker.click()}><FileUp size={16} /> Import</button>
    <button class="secondary" onclick={() => (studio.modal = 'style')}
      ><BookmarkPlus size={16} />Save current</button
    >
  </div>
  <p>Choose a design to restyle this project. The arrow opens a separate draft with the template text.</p>
  <div class="gallery">
    {#each items as item}
      {@const index = active.get(item.title) ?? 0}
      <div class="look">
        <button
          onclick={() => {
            studio.applyLook(item);
            studio.notify(item.title + ' applied');
          }}
        >
          <Art config={item.config} {index} {interactive} />
          <span>{item.title}</span>
        </button>
        <div class="lookControls">
          {#if item.id && item.config.wallets.length > 1}
            {#each item.config.wallets as wallet, i}
              <button
                class="pickAsset"
                aria-label={'Preview ' + item.title + ' with ' + wallet.symbol}
                title={wallet.name}
                aria-pressed={index === i}
                onclick={() => active.set(item.title, i)}
                ><span class="token">{@html coin(wallet)}</span></button
              >
            {/each}
          {/if}
          <Star {studio} title={item.title} />
          {#if item.id}<a
              class="icon"
              title={'Open ' + item.title + ' draft'}
              aria-label={'Open ' + item.title + ' draft'}
              href={'?style=' + item.id + '&coin=' + encodeURIComponent(item.config.wallets[index].symbol)}
              ><ArrowUpRight /></a
            >{:else}
            <button
              class="icon"
              title="Save template file"
              aria-label={'Download ' + item.title}
              onclick={() =>
                download('tip-ts-style.json', 'application/json', templateFile(item.title, item.config))}
              ><Download /></button
            >
            <button
              class="danger"
              class:icon={removing !== item.title}
              aria-label={(removing === item.title ? 'Confirm removal of ' : 'Remove ') + item.title}
              onclick={() => remove(item.title)}
            >
              {#if removing === item.title}Remove?{:else}<Trash2 />{/if}
            </button>
          {/if}
        </div>
      </div>
    {:else}<p>No matching templates.</p>{/each}
  </div>
{/if}
{#if error}<p role="alert">{error}</p>{/if}
