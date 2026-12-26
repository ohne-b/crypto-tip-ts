<script lang="ts">
  import Editor from './Editor.svelte';
  import Donor from './Donor.svelte';
  import { Studio } from './editor/studio.svelte';

  let path = $state(location.hash);
  // A shared card never needs access to a visitor's local editor projects.
  let session: Studio | undefined;
  function editor() {
    return (session ??= new Studio(new URLSearchParams(location.search)));
  }
  function storage(event: StorageEvent) {
    if (!session) return;
    session.library.refresh(event.key);
    if (event.key === session.key || event.key === null) session.conflict(event.newValue);
  }
</script>

<svelte:window onhashchange={() => (path = location.hash)} onstorage={storage} />
{#if path.startsWith('#give=')}
  {#key path}
    <Donor data={path.slice(6)} />
  {/key}
{:else}
  <Editor studio={editor()} />
{/if}
