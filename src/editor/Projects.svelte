<script lang="ts">
  import FileDown from '@lucide/svelte/icons/file-down';
  import FileUp from '@lucide/svelte/icons/file-up';
  import Plus from '@lucide/svelte/icons/plus';
  import Copy from '@lucide/svelte/icons/copy';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import { download } from '../export/files';
  import { blank, createProject, loadDraft, listProjects, templates, type Draft } from './project';
  import type { Studio } from './studio.svelte';
  let { studio }: { studio: Studio } = $props();
  let projects = $derived(listProjects().filter((p) => p.id !== studio.id));
  let picker: HTMLInputElement;
  let error = $state('');
  function create(doc: Draft) {
    try {
      location.assign('?project=' + createProject(doc));
    } catch {
      error = 'Cannot save this project. Check browser storage or save a JSON backup.';
    }
  }
  async function load(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1000000) throw Error('Choose a project under 1 MB.');
      create(loadDraft(JSON.parse(await file.text())));
    } catch (e) {
      error = e instanceof Error ? e.message : 'Invalid project file.';
    }
    picker.value = '';
  }
</script>

<label class="field"
  >Project name<input
    maxlength="50"
    value={studio.doc.projectName}
    onchange={(e) => studio.change({ projectName: e.currentTarget.value.trim() || 'Donation card' })}
  /></label
>
<p>
  {studio.problem || 'Projects save in this browser. JSON backups include all your public wallet details.'}
</p>
<div class="pair">
  <button class="secondary" onclick={() => create(blank())}><Plus size={16} />New project</button>
  <button
    class="secondary"
    onclick={() => create({ ...studio.doc, projectName: studio.doc.projectName.slice(0, 43) + ' copy' })}
    ><Copy size={16} />Duplicate</button
  >
</div>
<div class="pair">
  <button class="secondary" onclick={() => picker.click()}><FileUp size={16} />Open JSON</button>
  <button
    class="secondary"
    onclick={() => download('tip-ts.json', 'application/json', JSON.stringify(studio.doc, null, 2))}
    ><FileDown size={16} />Save JSON</button
  >
  <input
    hidden
    type="file"
    accept=".json,application/json"
    bind:this={picker}
    onchange={() => load(picker.files?.[0])}
  />
</div>
{#if projects.length}
  <h2>Other projects</h2>
  <div class="results">
    {#each projects as { id, doc }}
      <a class="assetName" href={'?project=' + id}
        ><span class="swatch" style:background={doc.color}></span><span
          >{doc.projectName}<small>{doc.wallets.length} wallets</small></span
        ><ChevronRight size={16} /></a
      >
    {/each}
  </div>
{/if}
{#if error}<p role="alert">{error}</p>{/if}
<button
  class="link danger"
  disabled={!!studio.problem}
  onclick={() => {
    studio.change(blank(templates.find((t) => t.id === studio.id)), '', 0);
    studio.modal = null;
    studio.notify('Project reset. Use undo to restore it.');
  }}><RotateCcw size={16} />Reset project</button
>
