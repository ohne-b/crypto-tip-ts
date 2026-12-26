<script lang="ts">
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import { ranges, options, validColor, clamp, type RangeKey } from '../renderer/config';
  import { resize, type Draft } from './project';
  import type { Studio } from './studio.svelte';
  type Key = keyof Omit<Draft, 'wallets'>;
  let {
    studio,
    field,
    label,
    unit = '',
    fallback = '',
    compact = false,
    choices,
    segments = false,
    limit = 72,
    limits,
  }: {
    studio: Studio;
    field: Key;
    label: string;
    unit?: string;
    fallback?: string;
    compact?: boolean;
    choices?: Record<string, string>;
    segments?: boolean;
    limit?: number;
    limits?: readonly number[];
  } = $props();
  let bounds = $derived(limits ?? (field in ranges ? ranges[field as RangeKey] : null));
  let value = $derived(bounds ? clamp(Number(studio.doc[field]), bounds[0], bounds[1]) : studio.doc[field]);
  let values = $derived(
    choices ? Object.keys(choices) : field in options ? options[field as keyof typeof options] : null,
  );
  let hex = $derived(String(value || fallback));
  function change(next: string | boolean | number) {
    if (bounds) {
      if (!Number.isFinite(next)) return;
      next = clamp(Math.round(Number(next)), bounds[0], bounds[1]);
      if (field === 'width' || field === 'height') {
        studio.change(resize(studio.doc, field, next), field);
        return;
      }
    }
    studio.change({ [field]: next }, values || typeof next === 'boolean' ? '' : field);
  }
  function setHex(input: HTMLInputElement) {
    const digits = input.value.trim().replace(/^#/, '').toUpperCase();
    const color = '#' + (digits.length === 3 ? digits.replace(/./g, '$&$&') : digits);
    if (validColor(color)) change(color);
    else studio.notify('Use a hex color like #F9B or #FF99BB.');
    input.value = validColor(color) ? color.slice(1) : hex.slice(1);
  }
</script>

{#if bounds}
  <div class="rangeRow">
    <span>{label}</span>
    <input
      type="range"
      disabled={bounds[0] === bounds[1]}
      min={bounds[0]}
      max={bounds[1]}
      value={Number(value)}
      aria-label={label}
      style:--filled={((Number(value) - bounds[0]) / Math.max(1, bounds[1] - bounds[0])) * 100 + '%'}
      oninput={(e) => change(e.currentTarget.valueAsNumber)}
    />
    <div class="number">
      <input
        aria-label={label + ' value'}
        type="number"
        min={bounds[0]}
        max={bounds[1]}
        value={Number(value)}
        onchange={(e) => {
          change(e.currentTarget.valueAsNumber);
          e.currentTarget.value = String(value);
        }}
      />{unit}
    </div>
  </div>
{:else if values}
  {#if segments}
    <div class="seg" role="group" aria-label={label}>
      {#each values as key}<button aria-pressed={value === key} onclick={() => change(key)}
          >{choices?.[key] ?? key[0].toUpperCase() + key.slice(1)}</button
        >{/each}
    </div>
  {:else}
    <label class="row"
      >{label}<select value={String(value)} onchange={(e) => change(e.currentTarget.value)}>
        {#each values as key}<option value={key}
            >{choices?.[key] ?? key[0].toUpperCase() + key.slice(1)}</option
          >{/each}
      </select></label
    >
  {/if}
{:else if typeof value === 'boolean'}
  <button class="row toggle" role="switch" aria-checked={value} onclick={() => change(!value)}
    >{label}<span></span></button
  >
{:else if fallback || ['color', 'patternColor', 'qrPaper', 'qrInk', 'qrEyeColor', 'qrBorderColor'].includes(field)}
  <div class="colorField">
    {#if !compact}<span>{label}</span>{/if}
    {#if fallback && !compact}
      <button
        class="icon automatic"
        aria-label={'Reset ' + label + ' color'}
        title={'Reset ' + label + ' color'}
        disabled={!value}
        onclick={() => change('')}><RotateCcw /></button
      >
    {/if}
    <span class="hex"
      ><input
        type="color"
        aria-label={label + ' color'}
        value={hex}
        oninput={(e) => change(e.currentTarget.value.toUpperCase())}
      />
      <span>#</span><input
        aria-label={label + ' hex'}
        maxlength="7"
        value={hex.slice(1)}
        spellcheck="false"
        onchange={(e) => setHex(e.currentTarget)}
        onkeydown={(e) => {
          if (e.key === 'Escape') e.currentTarget.value = hex.slice(1);
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
        }}
      /></span
    >
  </div>
{:else}
  <label class="field"
    >{label}
    <input
      maxlength={limit}
      value={String(value)}
      oninput={(e) => change(e.currentTarget.value)}
      onblur={(e) => {
        if (field !== 'subtitle' && !e.currentTarget.value.trim())
          change(
            field === 'copy'
              ? 'Copy address'
              : field === 'buttonLabel'
                ? 'Leave a tip'
                : 'Support this project',
          );
      }}
    />
  </label>
{/if}

<style>
  .automatic {
    margin-left: auto;
    width: 27px;
  }
  .automatic :global(svg) {
    width: 14px;
  }
</style>
