<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import Undo2 from '@lucide/svelte/icons/undo-2';
  import Redo2 from '@lucide/svelte/icons/redo-2';
  import Search from '@lucide/svelte/icons/search';
  import Sun from '@lucide/svelte/icons/sun';
  import Moon from '@lucide/svelte/icons/moon';
  import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
  import Check from '@lucide/svelte/icons/check';
  import CloudOff from '@lucide/svelte/icons/cloud-off';
  import Library from './editor/Library.svelte';
  import Paintbrush from '@lucide/svelte/icons/paintbrush';
  import Type from '@lucide/svelte/icons/type';
  import QrCode from '@lucide/svelte/icons/qr-code';
  import Wallet from '@lucide/svelte/icons/wallet';
  import X from '@lucide/svelte/icons/x';
  import logo from '../assets/tip-ts.svg?inline';
  import { Studio, type Panel } from './editor/studio.svelte';
  import { TipCard } from './widget/card';
  import { unpack } from './renderer/config';
  import Design from './editor/Design.svelte';
  import Content from './editor/Content.svelte';
  import QR from './editor/QR.svelte';
  import Wallets from './editor/Wallets.svelte';
  import WalletDialog from './editor/WalletDialog.svelte';
  import Preview from './editor/Preview.svelte';
  import Modal from './editor/Modal.svelte';
  import Projects from './editor/Projects.svelte';
  import Gallery from './editor/Gallery.svelte';
  import Find from './editor/Search.svelte';
  import Export from './export/Export.svelte';
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
  const studio = new Studio(new URLSearchParams(location.search));
  const panels = [
    ['Design', Paintbrush],
    ['Content', Type],
    ['QR code', QrCode],
    ['Wallets', Wallet],
  ] as const;
  const titles = {
    projects: 'Projects',
    gallery: 'Templates',
    wallet: 'Add wallet',
    export: 'Export',
    search: 'Find a setting',
    style: 'Save template',
  };
  let dark = $state(false);
  try {
    dark = localStorage.getItem('tipcard-theme') === 'dark';
  } catch {}
  function toggleTheme() {
    dark = !dark;
    try {
      localStorage.setItem('tipcard-theme', dark ? 'dark' : 'light');
    } catch {}
  }
  let path = $state(location.hash);
  let donor = $state<HTMLElement>();
  $effect(() => {
    if (!donor || !path.startsWith('#give=')) {
      document.title = 'tip-ts — Tip card editor';
      return;
    }
    try {
      const config = unpack(path.slice(6));
      if (config.wallets.some((w) => w.address.includes('-not-a-wallet-'))) throw Error();
      const card = new TipCard();
      card.config = config;
      donor.replaceChildren(card);
      document.title = config.title + ' · tip-ts';
    } catch {
      document.title = 'Invalid donation link · tip-ts';
      donor.textContent = 'This donation link is invalid. Ask the creator for a new link.';
    }
  });
  function keydown(e: KeyboardEvent) {
    if (e.isComposing || e.altKey || e.composedPath().some((el) => el instanceof HTMLDialogElement)) return;
    if (path.startsWith('#give=') || studio.modal || e.defaultPrevented || document.querySelector(':modal'))
      return;
    const key = e.key.toLowerCase();
    const editing =
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement;
    if (e.ctrlKey || e.metaKey) {
      if (key === 'k') studio.modal = 'search';
      else if (key === 'e') studio.export();
      else if ((key === 'z' || key === 'y') && !editing) studio.restore(key === 'z' && !e.shiftKey);
      else return;
      e.preventDefault();
    } else if (key === 'escape') studio.focused = false;
    else if (key === 'f' && !editing) studio.focused = !studio.focused;
  }
  function switchPanel(next: Panel) {
    studio.panel = next;
    if (studio.mode === 'QR code' && (next === 'Design' || next === 'Content')) studio.mode = 'Card';
  }
</script>

<svelte:window
  onkeydown={keydown}
  onhashchange={() => (path = location.hash)}
  onstorage={(e) => {
    studio.library.refresh(e.key);
    if (e.key === studio.key || e.key === null) studio.conflict(e.newValue);
  }}
/>
{#if path.startsWith('#give=')}
  <main class="donor" bind:this={donor}></main>
{:else}
  <div class="app" class:dark class:focused={studio.focused}>
    <header>
      <h1 class="brand"><img src={logo} alt="" />tip-ts</h1>
      <i></i>
      <button class="project" onclick={() => (studio.modal = 'projects')}
        ><span>{studio.doc.projectName}</span><ChevronDown size={15} /></button
      >
      {#if studio.problem}
        <button class="warning" onclick={() => (studio.modal = 'projects')} title={studio.problem}
          ><CloudOff size={17} />Unsaved</button
        >
      {:else if studio.saved}<span class="saved" title="Saved in this browser"
          ><Check size={14} />Saved locally</span
        >{/if}
      <div class="actions">
        <button
          class="icon"
          title="Undo (Ctrl Z)"
          aria-label="Undo"
          disabled={!studio.canUndo}
          onclick={() => studio.restore()}><Undo2 /></button
        >
        <button
          class="icon"
          title="Redo (Ctrl Shift Z)"
          aria-label="Redo"
          disabled={!studio.canRedo}
          onclick={() => studio.restore(false)}><Redo2 /></button
        >
        <i></i>
        <button
          class="icon searchButton"
          aria-label="Find a setting"
          title={'Find a setting (' + shortcut + ')'}
          onclick={() => (studio.modal = 'search')}
          ><Search /><span>Find a setting</span><kbd aria-hidden="true" data-key={shortcut}></kbd></button
        >
        <button class="icon theme" title="Toggle theme" aria-label="Toggle theme" onclick={toggleTheme}
          >{#if dark}<Sun />{:else}<Moon />{/if}</button
        >
        <button class="primary" onclick={() => studio.export()}>Export <ArrowUpRight size={17} /></button>
      </div>
    </header>
    <div class="workspace">
      <Library {studio} />
      <Preview {studio} />
      <aside aria-label="Card settings">
        <nav aria-label="Editor">
          {#each panels as [name, Icon]}<button
              aria-pressed={studio.panel === name}
              onclick={() => switchPanel(name)}><Icon size={18} />{name}</button
            >{/each}
        </nav>
        {#key studio.panel}
          <div class="inspector" id="inspector">
            {#if studio.panel === 'Design'}<Design {studio} />
            {:else if studio.panel === 'Content'}<Content {studio} />
            {:else if studio.panel === 'QR code'}<QR {studio} />
            {:else}<Wallets {studio} />{/if}
          </div>
        {/key}
      </aside>
    </div>
    {#if studio.modal}
      {#key studio.modal}
        <Modal
          title={studio.modal === 'wallet' && studio.editing !== null ? 'Edit wallet' : titles[studio.modal]}
          large={studio.modal === 'gallery'}
          close={() => (studio.modal = null)}
        >
          {#if studio.modal === 'wallet'}<WalletDialog {studio} />
          {:else if studio.modal === 'projects'}<Projects {studio} />
          {:else if studio.modal === 'gallery' || studio.modal === 'style'}<Gallery {studio} />
          {:else if studio.modal === 'search'}<Find {studio} />
          {:else}<Export {studio} />{/if}
        </Modal>
      {/key}
    {/if}
    {#if studio.toast}<div class="toast" role="status">
        {studio.toast}<button aria-label="Dismiss" onclick={() => (studio.toast = '')}><X size={14} /></button
        >
      </div>{/if}
  </div>
{/if}
