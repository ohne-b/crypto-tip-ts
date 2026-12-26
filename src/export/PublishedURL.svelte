<script lang="ts">
  import { normalizeBase } from './files';
  let { base = $bindable() }: { base: string } = $props();
  let normalized = $derived(normalizeBase(base));
</script>

<label class="field">
  Published editor URL
  <input
    type="url"
    placeholder="https://example.com/tip-ts/"
    spellcheck="false"
    autocapitalize="off"
    autocomplete="off"
    bind:value={base}
  />
</label>
{#if base && !normalized}
  <p role="alert">Use an HTTPS editor URL without a query string or fragment.</p>
{:else if /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(normalized)}
  <p class="warning">This URL only works on this computer. Use a public address before sharing.</p>
{/if}

<style>
  label {
    display: grid;
    align-items: center;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 12px;
  }
  @media (max-width: 430px) {
    label {
      grid-template-columns: 1fr;
      gap: 6px;
    }
  }
</style>
