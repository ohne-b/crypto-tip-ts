<script lang="ts">
  import Search from '@lucide/svelte/icons/search';
  import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
  import { tick } from 'svelte';
  import type { Studio, Panel } from './studio.svelte';
  let { studio }: { studio: Studio } = $props();
  let query = $state('');
  const entries: [Panel, string, string?][] = [
    ['Design', 'Templates, background, gradient and pattern'],
    ['Design', 'Logo, icon and watermark', 'logo'],
    ['Design', 'Size, padding, spacing and corners', 'frame'],
    ['Content', 'Heading, description and alignment'],
    ['Content', 'Typeface and text sizes', 'type'],
    ['Content', 'Address and copy button', 'copy'],
    ['QR code', 'Colors, transparency, position and shapes'],
    ['QR code', 'Error correction and margin', 'scan'],
    ['Wallets', 'Add wallet, network, memo and switcher'],
  ];
  async function jump(panel: Panel, id?: string) {
    studio.focused = false;
    studio.panel = panel;
    studio.modal = null;
    if (
      (studio.mode === 'QR code' && (panel === 'Design' || panel === 'Content')) ||
      (id === 'copy' && studio.mode === 'README')
    )
      studio.mode = 'Card';
    await tick();
    const section = document.getElementById(id ?? 'inspector');
    if (section instanceof HTMLDetailsElement) section.open = true;
    section?.scrollIntoView({ block: 'start' });
    section?.querySelector<HTMLElement>('summary,input,button')?.focus({ preventScroll: true });
  }
</script>

<label class="search"
  ><Search size={16} /><input
    aria-label="Search settings"
    placeholder="Find a setting"
    type="search"
    bind:value={query}
  /></label
>
<div class="results">
  {#each entries.filter(([panel, text]) => (panel + ' ' + text)
      .toLowerCase()
      .includes(query.trim().toLowerCase())) as [panel, text, id]}
    <button class="assetName" onclick={() => jump(panel, id)}
      ><span>{panel}<small>{text}</small></span><ArrowUpRight size={16} /></button
    >
  {:else}<p>No settings found.</p>{/each}
</div>
<p>Ctrl / ⌘ K to search · Z to undo · Shift Z to redo · E to export. Press F for focus mode.</p>
