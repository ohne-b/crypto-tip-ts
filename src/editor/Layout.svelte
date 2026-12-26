<script lang="ts">
  import type { Studio } from './studio.svelte';
  let { studio }: { studio: Studio } = $props();
  const layouts = [
    { title: 'Right', position: 'right', mode: 'inline' },
    { title: 'Left', position: 'left', mode: 'inline' },
    { title: 'Below', position: 'bottom', mode: 'inline' },
    { title: 'On click', position: null, mode: 'button' },
    { title: 'No QR', position: null, mode: 'off' },
  ] as const;
  let still = $derived(studio.mode === 'README');
  let visible = $derived(still ? layouts.slice(0, 3) : layouts);
  let mode = $derived(still ? 'inline' : studio.doc.qrMode);
</script>

<section id="layout">
  <div class="row">
    <h2>Layout</h2>
    <button class="link" onclick={() => (studio.panel = 'QR code')}>QR settings</button>
  </div>
  <div class="choices" role="group" aria-label="Card layout">
    {#each visible as layout}
      {@const { mode: target, position, title } = layout}
      {@const left = position === 'left'}
      {@const below = position === 'bottom'}
      <button
        aria-label={'Layout: ' + title}
        aria-pressed={mode === target && (!position || position === studio.doc.qrPosition)}
        onclick={() =>
          studio.change({
            ...(still ? {} : { qrMode: target }),
            ...(position ? { qrPosition: position } : {}),
          })}
      >
        <svg viewBox="0 0 48 34" aria-hidden="true">
          <rect
            x="1"
            y="1"
            width="46"
            height="32"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            rx="4"
          />
          <g fill="currentColor">
            <rect x={left ? 26 : 6} y="7" width={!position || below ? 30 : 16} height="3" rx="1" />
            <rect
              x={left ? 26 : 6}
              y="13"
              width={below ? 15 : !position ? 36 : 14}
              height="2"
              opacity=".55"
              rx="1"
            />
            {#if !below}<rect
                x={left ? 26 : 6}
                y="22"
                width={position ? 14 : 24}
                height="5"
                rx="1.5"
                opacity=".6"
              />{/if}
            {#if position}<rect
                x={below ? 18 : left ? 6 : 25}
                y={below ? 17 : 9}
                width={below ? 12 : 17}
                height={below ? 12 : 17}
                rx="2"
              />{/if}
            {#if target === 'button'}<rect x="35" y="20" width="7" height="7" rx="1.5" />{/if}
          </g>
        </svg>
        {title}
      </button>
    {/each}
  </div>
</section>

<style>
  .choices {
    display: flex;
    gap: 6px;
  }
  .choices button {
    flex: 1;
    flex-direction: column;
    color: var(--mute);
    gap: 5px;
    font-size: 11px;
    white-space: nowrap;
    padding: 7px 3px 4px;
    border-radius: 6px;
    border: 1px solid transparent;
  }
  .choices button:hover {
    background: var(--field);
    color: var(--ink);
  }
  .choices button[aria-pressed='true'] {
    color: var(--selected);
    background: var(--tint);
    border-color: currentColor;
  }
  svg {
    width: 100%;
    max-width: 38px;
  }
</style>
