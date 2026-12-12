<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import X from '@lucide/svelte/icons/x';
  let {
    title,
    close,
    children,
    large = false,
  }: { title: string; close: () => void; children: Snippet; large?: boolean } = $props();
  let dialog: HTMLDialogElement;
  onMount(() => {
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>('.search input')?.focus();
    return () => dialog.close();
  });
</script>

<dialog
  bind:this={dialog}
  class:large
  aria-labelledby="modal-title"
  oncancel={close}
  onpointerdown={(e) => {
    if (e.target === dialog) close();
  }}
>
  <div class="sheet">
    <div class="modalHead row">
      <h1 id="modal-title">{title}</h1>
      <button class="icon" aria-label="Close" onclick={close}><X /></button>
    </div>
    {@render children()}
  </div>
</dialog>
