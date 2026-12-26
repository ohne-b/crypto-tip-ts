<script lang="ts">
  import BookmarkPlus from '@lucide/svelte/icons/bookmark-plus';
  import Expand from '@lucide/svelte/icons/expand';
  import Check from '@lucide/svelte/icons/check';
  import Star from './Star.svelte';
  import Art from './Art.svelte';
  import type { Studio } from './studio.svelte';
  let { studio }: { studio: Studio } = $props();
  let filter = $state('All');
  let items = $derived(
    studio.library.items.filter((item) => {
      if (filter === 'Starred') return studio.library.starred.includes(item.title);
      if (filter === 'Saved') return !item.id;
      return true;
    }),
  );
</script>

<section class="library" aria-label="Template library">
  <div class="row heading">
    <h2>Templates</h2>
    <button class="link" aria-label="View all" onclick={() => (studio.modal = 'gallery')}
      >View all <Expand size={14} /></button
    >
  </div>
  <div class="seg" role="group" aria-label="Template collection">
    {#each ['All', 'Starred', 'Saved'] as name}
      <button aria-pressed={filter === name} onclick={() => (filter = name)}>{name}</button>
    {/each}
  </div>
  <div class="samples">
    {#each items as item (item.title)}
      {@const selected = studio.activeLook === item.title}
      <div class="sample">
        <button
          class="apply"
          aria-label={'Apply ' + item.title}
          aria-pressed={selected}
          onclick={() => studio.applyLook(item)}
        >
          <div class="thumb">
            <Art config={item.config} />
            {#if selected}<span class="selected"><Check size={12} /></span>{/if}
          </div>
          <span class="name">{item.title}</span>
        </button>
        <Star {studio} title={item.title} />
      </div>
    {:else}
      <p>
        {filter === 'Starred'
          ? 'Star a template to keep it here.'
          : 'Save your current design to reuse it in any project.'}
      </p>
    {/each}
  </div>
  <div class="save">
    <button class="secondary wide" onclick={() => (studio.modal = 'style')}
      ><BookmarkPlus size={16} />Save as template</button
    >
  </div>
</section>

<style>
  .library {
    border-right: 1px solid var(--line);
    padding: 0 18px;
  }
  .heading {
    min-height: 60px;
  }
  .heading h2 {
    font-size: 16px;
  }
  .link {
    font-size: 12px;
    gap: 6px;
  }
  .library .seg button {
    padding: 6px 4px;
    font-size: 12px;
  }
  .samples {
    margin: 0 -18px;
    flex: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 19px 20px 4px;
    scrollbar-width: thin;
    scrollbar-color: var(--line) transparent;
  }
  .sample {
    position: relative;
    margin-bottom: 17px;
  }
  .apply {
    width: 100%;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    border-radius: 9px;
    font-size: 13px;
    font-weight: 630;
  }
  .thumb {
    width: 100%;
    position: relative;
    border-radius: 10px;
  }
  .thumb :global(img) {
    width: 100%;
  }
  .thumb::after {
    content: '';
    position: absolute;
    inset: -4px;
    border-radius: 13px;
    border: 2px solid transparent;
  }
  .apply:hover .thumb::after {
    border-color: var(--control);
  }
  .apply[aria-pressed='true'] .thumb::after {
    border-color: var(--selected);
  }
  .apply[aria-pressed='true'] {
    color: var(--selected);
  }
  .selected {
    position: absolute;
    z-index: 1;
    display: grid;
    place-items: center;
    top: -8px;
    right: -8px;
    background: var(--accent);
    color: white;
    width: 19px;
    height: 19px;
    border-radius: 50%;
    box-shadow: 0 0 0 2px var(--surface);
  }
  .selected :global(svg) {
    stroke-width: 3;
  }
  .name {
    text-overflow: ellipsis;
    overflow: hidden;
    white-space: nowrap;
    max-width: calc(100% - 28px);
  }
  .sample :global(.star) {
    position: absolute;
    right: -5px;
    bottom: -5px;
  }
  .save {
    margin: 0 -18px;
    padding: 14px 16px;
    border-top: 1px solid var(--line);
  }
</style>
