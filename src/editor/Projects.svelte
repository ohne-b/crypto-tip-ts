<script lang="ts">
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import FileDown from '@lucide/svelte/icons/file-down';
  import FileUp from '@lucide/svelte/icons/file-up';
  import Plus from '@lucide/svelte/icons/plus';
  import Copy from '@lucide/svelte/icons/copy';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { tick } from 'svelte';
  import { download } from '../export/files';
  import { isText } from '../renderer/config';
  import Art from './Art.svelte';
  import { blank, createProject, loadDraft, listProjects, templates, type Draft } from './project';
  import type { Studio } from './studio.svelte';
  import {
    checkVersions,
    pointLimit,
    readVersions,
    removeVersion,
    saveVersion,
    type RestorePoint,
    type Versions,
  } from './versions';

  let { studio }: { studio: Studio } = $props();
  let projects = $derived(listProjects().filter((p) => p.id !== studio.id));
  let picker = $state<HTMLInputElement>();
  let error = $state('');
  let message = $state('');
  let busy = $state(false);
  let confirming = $state(false);
  let showPoints = $state(false);
  let label = $state('');
  let versions = $state.raw<Versions>();
  let selected = $state.raw<RestorePoint>();
  let wallet = $state(0);
  let heading = $state<HTMLHeadingElement>();
  let cancel = $state<HTMLButtonElement>();
  let action = $state<HTMLButtonElement>();
  let pointName = $state<HTMLInputElement>();

  function problem(reason: unknown) {
    error = reason instanceof Error ? reason.message : 'Could not update this project.';
  }
  function current() {
    try {
      studio.conflict(localStorage.getItem(studio.key));
      return !studio.problem;
    } catch {
      error = 'Storage unavailable. Save a JSON backup.';
      return false;
    }
  }
  function create(doc: Draft, duplicate = false) {
    if (!duplicate && !current()) return;
    try {
      location.assign('?project=' + createProject(doc));
    } catch {
      error = 'Cannot save this project. Check browser storage or save a JSON backup.';
    }
  }
  function duplicate() {
    // Leave space for the suffix without cutting a surrogate pair in half.
    const name = studio.doc.projectName
      .slice(0, 45)
      .replace(/[\uD800-\uDBFF]$/, '')
      .trimEnd();
    create({ ...studio.doc, projectName: name + ' copy' }, true);
  }
  async function confirmAction(next: boolean) {
    confirming = next;
    await tick();
    (next ? cancel : action)?.focus();
  }
  function rename(input: HTMLInputElement) {
    const name = input.value.trim() || 'Donation card';
    error = '';
    if (isText(name, 50)) studio.change({ projectName: name });
    else error = 'Choose a project name of up to 50 visible characters.';
    input.value = studio.doc.projectName;
  }
  async function load(file?: File) {
    if (!file) return;
    busy = true;
    try {
      if (file.size > 1000000) throw Error('Choose a project under 1 MB.');
      const doc = loadDraft(JSON.parse(await file.text()));
      if (studio.modal === 'projects') create(doc);
    } catch (e) {
      if (e instanceof SyntaxError) error = 'Choose a valid JSON file.';
      else problem(e);
    } finally {
      busy = false;
    }
  }
  function backup(doc: Draft) {
    download('tip-ts.json', 'application/json', JSON.stringify(doc, null, 2));
  }
  function open(points: boolean) {
    error = message = '';
    confirming = false;
    showPoints = points;
    selected = versions = undefined;
    if (points) {
      try {
        versions = readVersions(studio.id);
      } catch (e) {
        problem(e);
      }
    }
  }
  async function preview(point: RestorePoint) {
    error = message = '';
    wallet = 0;
    selected = point;
    await tick();
    heading?.focus();
  }
  async function update(remove?: RestorePoint) {
    if (!versions || busy) return;
    error = message = '';
    busy = true;
    try {
      if (remove) {
        versions = await removeVersion(versions, remove);
        selected = undefined;
        message = 'Restore point removed.';
        await tick();
        pointName?.focus();
      } else if (current()) {
        versions = await saveVersion(versions, label, studio.doc);
        label = '';
        message = 'Restore point saved.';
      }
    } catch (e) {
      problem(e);
    } finally {
      confirming = busy = false;
    }
  }
  function replace(point?: RestorePoint) {
    error = message = '';
    if (!current()) return;
    try {
      if (point && versions) checkVersions(versions);
      const next = point?.doc ?? blank(templates.find((t) => t.id === studio.id));
      const changed = studio.change(next, '', 0);
      if (studio.problem) {
        if (changed) studio.restore();
        error = 'Your previous draft is still open.';
        return;
      }
      studio.modal = null;
      studio.notify(point ? 'Project restored. Use undo to go back.' : 'Project reset. Use undo to go back.');
    } catch (e) {
      problem(e);
    }
  }
</script>

<div class="seg" role="group" aria-label="Project tools">
  <button aria-pressed={!showPoints} disabled={busy} onclick={() => open(false)}>This project</button>
  <button aria-pressed={showPoints} disabled={busy} onclick={() => open(true)}>Restore points</button>
</div>
{#if studio.problem}
  <p role="alert">{studio.problem}</p>
{/if}
{#if !showPoints}
  <label class="field">
    Project name
    <input
      maxlength="50"
      value={studio.doc.projectName}
      onchange={(e) => rename(e.currentTarget)}
      onkeydown={(e) => {
        if (e.key === 'Enter' && !e.isComposing) e.currentTarget.blur();
      }}
    />
  </label>
  <div class="pair">
    <button class="secondary" disabled={busy || !!studio.problem} onclick={() => create(blank())}
      ><Plus size={16} />New project</button
    >
    <button class="secondary" disabled={busy} onclick={duplicate}><Copy size={16} />Duplicate</button>
  </div>
  <div class="pair">
    <button class="secondary" disabled={busy || !!studio.problem} onclick={() => picker?.click()}
      ><FileUp size={16} />Open JSON</button
    >
    <button class="secondary" onclick={() => backup(studio.doc)}><FileDown size={16} />Save JSON</button>
    <input
      hidden
      type="file"
      accept=".json,application/json"
      bind:this={picker}
      onchange={(e) => {
        load(e.currentTarget.files?.[0]);
        e.currentTarget.value = '';
      }}
    />
  </div>
  <p>
    Projects save in this browser. JSON backups include all public wallets. Opening a backup creates a
    separate project.
  </p>
  {#if projects.length}
    <h2>Other projects</h2>
    <div class="results">
      {#each projects as { id, doc }}
        <a
          class="assetName"
          href={'?project=' + id}
          target={studio.problem ? '_blank' : undefined}
          rel="noreferrer"
        >
          <span class="swatch" style:background={doc.color}></span>
          <span
            >{doc.projectName}<small
              >{doc.wallets.length} {doc.wallets.length === 1 ? 'wallet' : 'wallets'}</small
            ></span
          >
          <ChevronRight size={16} />
        </a>
      {/each}
    </div>
  {/if}
  {#if confirming}
    <p>Reset the design, text and wallets? Saved restore points will stay in this browser.</p>
    <div class="pair">
      <button class="secondary" bind:this={cancel} onclick={() => confirmAction(false)}>Cancel</button>
      <button class="secondary danger" disabled={!!studio.problem} onclick={() => replace()}
        >Confirm reset</button
      >
    </div>
  {:else}
    <button
      class="link danger"
      disabled={busy || !!studio.problem}
      bind:this={action}
      onclick={() => confirmAction(true)}><RotateCcw size={16} />Reset project</button
    >
  {/if}
{:else if selected}
  {@const doc = selected.doc}
  {@const recipient = doc.wallets[wallet]}
  <div class="row wrap">
    <button class="link" onclick={() => open(true)} disabled={busy}><ArrowLeft size={16} />All points</button>
    <small>{new Date(selected.savedAt).toLocaleString()}</small>
  </div>
  <h2 tabindex="-1" bind:this={heading}>{selected.name}</h2>
  <div class="art">
    <Art
      config={{ ...doc, wallets: doc.wallets.length ? doc.wallets : studio.sampleWallets }}
      index={wallet}
      alt={'Saved card for ' + doc.projectName}
    />
  </div>
  {#if doc.wallets.length > 1}
    <label class="row"
      >Preview wallet
      <select bind:value={wallet}>
        {#each doc.wallets as w, i}<option value={i}>{w.symbol} · {w.network}</option>{/each}
      </select>
    </label>
  {/if}
  {#if recipient}
    <div class="address">
      <strong>{recipient.symbol} · {recipient.network}</strong>
      <code>{recipient.address}</code>
      {#if recipient.memo}<small>Memo or tag</small><code>{recipient.memo}</code>{/if}
    </div>
  {:else}
    <p>This point uses sample wallets. It contains no receiving addresses.</p>
  {/if}
  {#if confirming}
    <p>Delete this restore point? Your current project will stay as it is. This cannot be undone.</p>
    <div class="pair">
      <button class="secondary" disabled={busy} bind:this={cancel} onclick={() => confirmAction(false)}
        >Cancel</button
      >
      <button class="secondary danger" disabled={busy} onclick={() => update(selected)}
        >Confirm removal</button
      >
    </div>
  {:else}
    <p>
      Restoring replaces the current name, design, text and wallets with the saved project <strong
        >{doc.projectName}</strong
      >. You can undo this change.
    </p>
    <button class="primary" disabled={busy || !!studio.problem} onclick={() => replace(selected)}
      ><RotateCcw size={16} />Restore project</button
    >
    <div class="row wrap">
      <button class="link danger" bind:this={action} onclick={() => confirmAction(true)}
        ><Trash2 size={15} />Remove point</button
      >
      <button class="link" onclick={() => backup(doc)}><FileDown size={15} />Save point as JSON</button>
    </div>
  {/if}
{:else if versions}
  <div class="row">
    <h2>Saved in this browser</h2>
    <small>{versions.points.length} / {pointLimit}</small>
  </div>
  <p>
    Each point saves this project's name, design, text and all public wallets. Preview a point before
    restoring it.
  </p>
  {#if versions.points.length < pointLimit}
    <form
      class="savePoint"
      onsubmit={(e) => {
        e.preventDefault();
        update();
      }}
    >
      <input
        aria-label="Restore point name"
        bind:this={pointName}
        oninput={() => {
          error = message = '';
        }}
        maxlength="50"
        placeholder="Restore point name"
        bind:value={label}
        required
      />
      <button class="primary" disabled={busy || !!studio.problem || !label.trim()}>Save point</button>
    </form>
  {:else}
    <p>Remove a point to make room for a new one.</p>
  {/if}
  {#if versions.points.length}
    <div class="results">
      {#each versions.points as point}
        <button class="assetName" disabled={busy} onclick={() => preview(point)}>
          <span class="swatch" style:background={point.doc.color}></span>
          <span>{point.name}<small>{new Date(point.savedAt).toLocaleString()}</small></span>
          <ChevronRight size={16} />
        </button>
      {/each}
    </div>
  {/if}
{/if}
{#if message}<p role="status">{message}</p>{/if}
{#if error}<p role="alert">{error}</p>{/if}

<style>
  .savePoint {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
  }
  .savePoint input {
    border: 1px solid var(--line);
    background: var(--field);
    border-radius: 7px;
    padding: 8px;
  }
  .art {
    display: grid;
    justify-items: center;
  }
  .art :global(img) {
    max-height: 24dvh;
  }
  .results :focus-visible {
    outline-offset: -2px;
  }
  .address {
    display: grid;
    gap: 4px;
    padding: 10px 12px;
    border-radius: 7px;
    background: var(--field);
  }
  code {
    font-size: 13px;
    white-space: pre-wrap;
    user-select: all;
  }
  .address,
  p,
  h2 {
    overflow-wrap: anywhere;
  }
</style>
