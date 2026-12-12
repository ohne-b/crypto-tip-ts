<script lang="ts">
  import { SvelteMap } from 'svelte/reactivity';
  import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
  import BookmarkPlus from '@lucide/svelte/icons/bookmark-plus';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Search from '@lucide/svelte/icons/search';
  import { templates, appearance, readLooks, samples, type Look } from './project';
  import type { Studio } from './studio.svelte';
  import { clean, theme, coin } from '../renderer/config';
  import Art from './Art.svelte';
  let { studio }: { studio: Studio } = $props();
  let personal = $state.raw(readLooks());
  let name = $state('');
  let search = $state('');
  let filter = $state('All');
  const active = new SvelteMap<string, number>();
  let interactive = $state(true);
  let error = $state('');
  let items = $derived(
    [...personal, ...templates]
      .map((item, i) => ({
        title: item.title,
        id: 'id' in item ? item.id : null,
        personal: i < personal.length,
        config: clean({ wallets: samples, ...item.config }),
      }))
      .filter(({ title, personal, config }) => {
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
        if (filter === 'Saved') return personal;
        if (filter === 'Patterned') return config.showPattern;
        if (filter === 'Light' || filter === 'Dark') return theme(config).dark === (filter === 'Dark');
        return true;
      }),
  );
  function store(looks: Look[]) {
    try {
      localStorage.setItem('tipcard-looks', JSON.stringify(looks));
      personal = looks;
      return true;
    } catch {
      error = 'Could not save your templates in this browser.';
      return false;
    }
  }
  function save() {
    if (
      !name.trim() ||
      [...personal, ...templates].some((x) => x.title.toLowerCase() === name.trim().toLowerCase())
    ) {
      error = 'Choose a unique template name.';
      return;
    }
    if (store([{ title: name.trim(), config: appearance(studio.doc) }, ...personal])) {
      studio.modal = null;
      studio.notify('Template saved');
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
      >{#each ['All', 'Light', 'Dark', 'Patterned', 'Saved'] as f}<option>{f}</option>{/each}</select
    >
    <div class="seg">
      <button aria-pressed={interactive} onclick={() => (interactive = true)}>Interactive</button>
      <button aria-pressed={!interactive} onclick={() => (interactive = false)}>README</button>
    </div>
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
            studio.change(appearance(item.config));
            studio.modal = null;
            studio.notify(item.title + ' applied');
          }}
        >
          <Art config={item.config} {index} {interactive} />
          <span>{item.title}</span>
        </button>
        <div class="lookControls">
          {#if item.config.wallets.length > 1}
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
          {#if item.id}<a
              class="icon"
              title={'Open ' + item.title + ' draft'}
              aria-label={'Open ' + item.title + ' draft'}
              href={'?style=' + item.id + '&coin=' + encodeURIComponent(item.config.wallets[index].symbol)}
              ><ArrowUpRight /></a
            >{/if}
          {#if item.personal}<button
              class="icon danger"
              aria-label={'Remove ' + item.title}
              onclick={() => store(personal.filter((x) => x.title !== item.title))}><Trash2 /></button
            >{/if}
        </div>
      </div>
    {:else}<p>No matching templates.</p>{/each}
  </div>
{/if}
{#if error}<p role="alert">{error}</p>{/if}
