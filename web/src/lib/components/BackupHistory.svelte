<script lang="ts">
  // Failed attempts are runtime events; this list holds only completed restore
  // points that still exist.
  import { untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { downloadBackup, type RestorePoint } from '../api/backups';
  import type { Device } from '../api/devices';
  import { liveRun } from '../events.svelte';
  import { restorePointsOf, restorePointsStore } from '../stores.svelte';
  import { Submit } from '../submit.svelte';
  import BackupBrowser from './BackupBrowser.svelte';
  import DeletePointsDialog from './DeletePointsDialog.svelte';
  import ErrorLine from './ErrorLine.svelte';
  import Pager from './Pager.svelte';
  import RestorePointItem from './RestorePointItem.svelte';

  let { device, onrestore }: {
    device: Device;
    /** Open the restore flow with this snapshot preselected. */
    onrestore: (snapshotId: string) => void;
  } = $props();

  $effect(() => restorePointsStore.start());
  const restorePoints = $derived(restorePointsOf(device.udid));
  const loadError = $derived(restorePointsStore.loadError('backup_history_failed'));
  const live = $derived(liveRun(device.udid));

  // Checkboxes appear only in selection mode; leaving it drops the selection.
  let selecting = $state(false);
  const selected = new SvelteSet<string>();
  let pending = $state<RestorePoint[]>([]);
  // The snapshot whose download is being checked before the browser takes it.
  let downloading = $state<string | null>(null);
  const download = new Submit('download_failed');
  let browsing = $state<RestorePoint | null>(null);

  const size = 10;
  let page = $state(1);
  const pagePoints = $derived(restorePoints.slice((page - 1) * size, page * size));

  // The selection acts only on listed points — a refresh may have dropped some.
  // It survives paging; All covers the open page.
  const ticked = (point: RestorePoint) => selected.has(point.snapshotId);
  const selectedPoints = $derived(restorePoints.filter(ticked));

  function stopSelecting() {
    selecting = false;
    selected.clear();
  }
  // Nothing left to select (e.g. everything was deleted) ends the mode.
  $effect(() => {
    if (restorePoints.length === 0) untrack(stopSelecting);
  });

  function select(points: RestorePoint[], on: boolean) {
    for (const point of points) {
      if (on) selected.add(point.snapshotId);
      else selected.delete(point.snapshotId);
    }
  }
</script>

<section class="rounded-box bg-base-100 p-2">
  <div class="flex h-14 items-center justify-between gap-2 pr-2 pl-4">
    <h2 class="truncate font-medium">Restore points</h2>
    {#if selecting}
      <div class="flex items-center gap-1">
        <button type="button" class="btn btn-ghost btn-sm" onclick={() => select(pagePoints, !pagePoints.every(ticked))}>All</button>
        <button
          type="button"
          class="btn btn-error btn-sm tabular-nums"
          disabled={live !== null || selectedPoints.length === 0}
          onclick={() => (pending = selectedPoints)}
          title={live ? 'Another operation is running on this device' : 'Delete the selected restore points'}
        >
          Delete {selectedPoints.length}…
        </button>
        <button type="button" class="btn btn-ghost btn-sm" onclick={stopSelecting}>Cancel</button>
      </div>
    {:else if restorePoints.length > 0}
      <button type="button" class="btn btn-ghost btn-sm" onclick={() => (selecting = true)}>Select</button>
    {/if}
  </div>

  <ErrorLine error={loadError ?? download.failure} className="px-4 pb-4" />
  {#if !restorePointsStore.ready && !loadError}
    <div class="m-2 h-64 skeleton rounded-2xl" aria-hidden="true"></div>
  {:else if !loadError && restorePoints.length === 0}
    <p class="px-4 pb-5 text-sm text-base-content/60">Completed backups will appear here</p>
  {:else if !loadError}
    <ul>
      {#each pagePoints as point (point.snapshotId)}
        <RestorePointItem
          {point}
          {device}
          downloading={download.busy ? downloading : null}
          selected={selecting ? ticked(point) : null}
          onselect={(on) => select([point], on)}
          onrestore={() => onrestore(point.snapshotId)}
          onbrowse={() => (browsing = point)}
          ondownload={() => {
            downloading = point.snapshotId;
            void download.run(() => downloadBackup(point.snapshotId));
          }}
          ondelete={() => (pending = [point])}
        />
      {/each}
    </ul>
    <Pager bind:page {size} total={restorePoints.length} label="Restore point pages" />
  {/if}
</section>

{#if browsing}
  <BackupBrowser point={browsing} {device} onclose={() => (browsing = null)} />
{/if}
{#if pending.length > 0}
  <DeletePointsDialog udid={device.udid} points={pending} ondeleted={stopSelecting} onclose={() => (pending = [])} />
{/if}
