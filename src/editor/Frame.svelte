<script lang="ts">
  import { resize, type Draft } from './project';
  import { type Studio } from './studio.svelte';
  import { clamp, ranges } from '../renderer/config';
  let { studio, scale }: { studio: Studio; scale: number } = $props();

  let drag: { x: number; y: number; doc: Draft; scale: number; pointer: number; group: string } | undefined;
  let dragging = $state(false);
  let group = 0;
  const corners = [
    { name: 'top left', dx: -1, dy: -1 },
    { name: 'top right', dx: 1, dy: -1 },
    { name: 'bottom left', dx: -1, dy: 1 },
    { name: 'bottom right', dx: 1, dy: 1 },
  ];
  function start(e: PointerEvent & { currentTarget: HTMLButtonElement }) {
    if (e.button !== 0 || drag) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging = true;
    drag = {
      x: e.clientX,
      y: e.clientY,
      doc: studio.doc,
      scale,
      pointer: e.pointerId,
      group: 'drag-' + ++group,
    };
  }
  function move(e: PointerEvent, dx: number, dy: number) {
    if (!drag || drag.pointer !== e.pointerId) return;
    const { x, y, doc, scale, group } = drag;
    const width = doc.width + (2 * dx * (e.clientX - x)) / scale;
    const height = doc.height + (2 * dy * (e.clientY - y)) / scale;
    const horizontal = Math.abs(width - doc.width) > Math.abs(height - doc.height);
    if (doc.locked || e.shiftKey) {
      studio.change(
        resize({ ...doc, locked: true }, horizontal ? 'width' : 'height', horizontal ? width : height),
        group,
      );
    } else {
      studio.change(
        {
          width: clamp(Math.round(width), ...ranges.width),
          height: clamp(Math.round(height), ...ranges.height),
        },
        group,
      );
    }
  }
  function finish(e: PointerEvent) {
    if (drag?.pointer !== e.pointerId) return;
    drag = undefined;
    dragging = false;
  }
  function nudge(e: KeyboardEvent, dx: number, dy: number) {
    const step = e.shiftKey ? 10 : 1;
    const doc = studio.doc;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      studio.change(resize(doc, 'width', doc.width + (e.key === 'ArrowRight' ? 1 : -1) * dx * step), 'width');
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      studio.change(
        resize(doc, 'height', doc.height + (e.key === 'ArrowDown' ? 1 : -1) * dy * step),
        'height',
      );
    } else return;
    e.preventDefault();
  }
</script>

<div class="bounds" class:dragging>
  {#each corners as { name, dx, dy }}
    <button
      title="Drag to resize · Shift to lock proportions · Arrow keys for fine adjustments"
      aria-label={'Resize ' + name + ' corner'}
      class:right={dx > 0}
      class:bottom={dy > 0}
      style:cursor={dx * dy > 0 ? 'nwse-resize' : 'nesw-resize'}
      onpointerdown={start}
      onpointermove={(e) => move(e, dx, dy)}
      onlostpointercapture={finish}
      onkeydown={(e) => nudge(e, dx, dy)}
    ></button>
  {/each}
  <span class="dimensions">{studio.frame.width} × {studio.frame.cardHeight}</span>
</div>

<style>
  .bounds {
    position: absolute;
    inset: -7px;
    pointer-events: none;
    color: var(--selected);
  }
  .bounds:is(.dragging, :focus-within, :hover) {
    outline: 1px solid currentColor;
  }
  button {
    pointer-events: auto;
    position: absolute;
    top: -12px;
    left: -12px;
    height: 24px;
    width: 24px;
    touch-action: none;
  }
  button::after {
    content: '';
    width: 8px;
    height: 8px;
    box-sizing: border-box;
    background: var(--surface);
    border: 1.5px solid currentColor;
    border-radius: 1px;
  }
  .bottom {
    top: auto;
    bottom: -12px;
  }
  .right {
    left: auto;
    right: -12px;
  }
  button:focus-visible::after,
  button:hover::after,
  .dragging button::after {
    background: var(--selected);
  }
  .dimensions {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    bottom: -31px;
    font:
      500 11px/1.5 ui-monospace,
      monospace;
    background: var(--surface);
    border: 1px solid var(--line);
    padding: 1px 6px;
    border-radius: 4px;
    white-space: nowrap;
  }
  .bounds:is(.dragging, :focus-within, :hover) .dimensions {
    background: var(--accent);
    color: #fff;
  }
  @media (max-width: 760px) {
    .bounds {
      display: none;
    }
  }
</style>
