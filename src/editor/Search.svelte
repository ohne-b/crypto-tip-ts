<script lang="ts">
  import Search from '@lucide/svelte/icons/search';
  import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
  import { tick } from 'svelte';
  import type { Studio, Panel, Mode, ExportTarget } from './studio.svelte';
  let { studio }: { studio: Studio } = $props();
  let query = $state('');
  let cursor = $state(0);
  let results: HTMLDivElement;
  type Entry = [Panel | 'Projects' | 'Templates', string, string?, Mode?] | ['Export', string, ExportTarget];
  const entries: Entry[] = [
    ['Design', 'Background, palettes and radial or linear gradients', 'background'],
    ['Design', 'Text color, heading, accents and contrast', 'ink'],
    ['Design', 'Layout and QR position', 'layout'],
    ['Design', 'Pattern, opacity, scale and rotation', 'pattern'],
    ['Design', 'Logo, icon and watermark', 'logo'],
    ['Design', 'Size, padding, spacing and corners', 'frame'],
    ['Content', 'Heading, description, case, alignment and fonts', 'text'],
    ['Content', 'Typeface sizes and letter spacing', 'type'],
    ['Content', 'Short or full address', 'address'],
    ['Content', 'Copy button, shape, opacity and alignment', 'copy', 'Card'],
    ['Content', 'Website button label, icon, size and color', 'trigger', 'Button'],
    ['QR code', 'Colors, transparency, position and shapes'],
    ['QR code', 'Test scan and verify QR readability', 'test-scan'],
    ['QR code', 'Error correction and margin', 'scan'],
    ['Wallets', 'Add wallet, paste a list, network, memo and switcher'],
    ['Templates', 'Browse, star, import and save designs'],
    ['Projects', 'Rename, duplicate, backup, JSON and restore points'],
    ['Export', 'Website, HTML embed and web component', 'Website'],
    ['Export', 'React component and standalone JSX', 'React'],
    ['Export', 'GitHub README badge with Shields.io', 'Hosted badge'],
    ['Export', 'README image and Markdown for one or all wallets', 'README'],
    ['Export', 'Download QR code as SVG or PNG', 'QR code'],
    ['Export', 'Share link and downloadable badge', 'Link'],
    ['Export', 'Offline ZIP bundle', 'Bundle'],
  ];
  let filtered = $derived(
    entries.filter(([panel, text]) =>
      query
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .every((term) => (panel + ' ' + text).toLowerCase().includes(term)),
    ),
  );
  async function jump([panel, , id, mode]: Entry) {
    studio.focused = false;
    if (panel === 'Projects') {
      studio.modal = 'projects';
      return;
    }
    if (panel === 'Templates') {
      studio.modal = 'gallery';
      return;
    }
    if (panel === 'Export') {
      studio.export(id);
      return;
    }
    studio.panel = panel;
    studio.modal = null;
    if (mode) studio.mode = mode;
    else if (studio.mode === 'QR code' && (panel === 'Design' || panel === 'Content')) studio.mode = 'Card';
    else if (panel === 'QR code' && studio.doc.qrMode === 'off' && (id === 'scan' || id === 'test-scan'))
      studio.mode = 'QR code';
    await tick();
    const inspector = document.getElementById('inspector');
    const section = (id ? document.getElementById(id) : null) ?? inspector;
    if (section instanceof HTMLDetailsElement) section.open = true;
    if (section === inspector) inspector?.scrollTo(0, 0);
    else section?.scrollIntoView({ block: 'start' });
    section?.querySelector<HTMLElement>('summary,input,button,select')?.focus({ preventScroll: true });
  }
  function navigate(e: KeyboardEvent) {
    if (e.isComposing || !filtered.length) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      jump(filtered[cursor]);
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    cursor = (cursor + (e.key === 'ArrowDown' ? 1 : -1) + filtered.length) % filtered.length;
    results.children[cursor]?.scrollIntoView({ block: 'nearest' });
  }
</script>

<label class="search">
  <Search size={16} /><input
    aria-label="Search settings"
    placeholder="Search settings or tools"
    type="search"
    role="combobox"
    aria-expanded="true"
    aria-controls="matches"
    aria-activedescendant={filtered.length ? 'setting-' + cursor : undefined}
    bind:value={query}
    oninput={() => {
      cursor = 0;
      results.scrollTop = 0;
    }}
    onkeydown={navigate}
  />
</label>
<div class="results" role="listbox" aria-label="Matching settings" id="matches" bind:this={results}>
  {#each filtered as entry, i}
    <button
      class="assetName"
      role="option"
      tabindex="-1"
      id={'setting-' + i}
      aria-selected={cursor === i}
      onclick={() => jump(entry)}
    >
      <span>{entry[1]}<small>{entry[0]}</small></span><ArrowUpRight size={16} />
    </button>
  {/each}
</div>
{#if !filtered.length}<p role="status">No settings found.</p>{/if}
<p>Use ↑ ↓ and Enter to open a result. Press F for focus mode, 1 for actual size or 0 to fit.</p>

<style>
  .assetName[aria-selected='true'] {
    background: var(--tint);
    color: var(--selected);
  }
</style>
