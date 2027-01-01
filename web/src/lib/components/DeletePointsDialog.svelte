<script lang="ts">
  import { untrack } from 'svelte';
  import { snapshotsReclaimable, type RestorePoint } from '../api/backups';
  import { formatBytes, formatDateTime } from '../format';
  import { deleteRestorePoints } from '../stores.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import Icon from './Icon.svelte';

  let { udid, points, ondeleted, onclose }: {
    udid: string;
    points: RestorePoint[];
    ondeleted: () => void;
    onclose: () => void;
  } = $props();

  // What was asked about stays fixed for the dialog's life.
  const asked = untrack(() => points);
  const ids = asked.map((point) => point.snapshotId);
  const many = asked.length > 1;
  // Honest "space freed": data no kept restore point still references.
  const reclaim = untrack(() => snapshotsReclaimable(udid, ids));
</script>

<ConfirmDialog
  title={many ? `Delete ${asked.length} restore points?` : 'Delete this restore point?'}
  icon="trash"
  confirmLabel="Delete"
  busyLabel="Deleting…"
  cancelLabel={many ? 'Keep them' : 'Keep it'}
  failureCode="snapshot_delete_failed"
  onconfirm={async () => {
    await deleteRestorePoints(udid, ids);
    ondeleted();
  }}
  {onclose}
>
  <p class="py-3 text-sm text-base-content/70">
    {#if many}
      The {asked.length} selected restore points will be removed. Other restore points are not affected.
    {:else}
      The backup from <span class="font-medium">{formatDateTime(asked[0].created)}</span> will be removed. Other restore
      points are not affected.
    {/if}
  </p>
  <p class="flex items-center gap-1.5 rounded-box bg-base-200 p-3 text-sm">
    <Icon name="info" size={14} />
    {#await reclaim}
      <span class="text-base-content/60">Calculating space freed…</span>
    {:then bytes}
      <span>Frees about <span class="font-medium tabular-nums">{formatBytes(bytes)}</span> on disk</span>
    {:catch}
      <span class="text-base-content/60">Space could not be calculated right now</span>
    {/await}
  </p>
</ConfirmDialog>
