<script lang="ts">
  import Star from '@lucide/svelte/icons/star';
  import type { Studio } from './studio.svelte';
  let { studio, title }: { studio: Studio; title: string } = $props();
  let active = $derived(studio.library.starred.includes(title));
</script>

<button
  class="icon star"
  aria-pressed={active}
  aria-label={'Star ' + title}
  title={(active ? 'Unstar ' : 'Star ') + title}
  onclick={() => {
    try {
      studio.library.star(title);
    } catch {
      studio.notify('Could not save favorites in this browser.');
    }
  }}
>
  <Star fill={active ? 'currentColor' : 'none'} />
</button>

<style>
  .star {
    width: 28px;
    height: 28px;
    color: var(--mute);
  }
  .star :global(svg) {
    width: 15px;
    height: 15px;
  }
</style>
