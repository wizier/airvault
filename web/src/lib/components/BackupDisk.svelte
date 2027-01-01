<script lang="ts">
  // The disk the backups are on: what is free, and whose backups take the rest.
  import type { Device } from '../api/devices';
  import { formatBytes } from '../format';
  import { backupDiskStore } from '../stores.svelte';
  import StorageBar, { type StorageSegment } from './StorageBar.svelte';

  let { devices }: { devices: Device[] } = $props();

  $effect(() => backupDiskStore.start());
  const disk = $derived(backupDiskStore.data);

  // The largest first, paler from one to the next; from the fourth on they share a shade.
  const SHADES = ['bg-primary', 'bg-primary/70', 'bg-primary/45', 'bg-primary/25'];
  const segments = $derived.by((): StorageSegment[] => {
    if (!disk) return [];
    const owners = devices
      .map((device) => ({ key: device.udid, label: device.name, bytes: device.diskBytes ?? 0 }))
      .sort((a, b) => b.bytes - a.bytes)
      .map((owner, i) => ({ ...owner, cls: SHADES[Math.min(i, SHADES.length - 1)] }));
    const backups = owners.reduce((sum, owner) => sum + owner.bytes, 0);
    return [
      ...owners,
      { key: '', label: 'Other', bytes: disk.total - disk.free - backups, cls: 'bg-base-content/35' },
    ].filter((segment) => segment.bytes > 0);
  });
</script>

{#if disk}
  <section class="px-3 text-sm" aria-label="Backup disk">
    <h2 class="flex flex-wrap justify-between gap-x-3">
      <span class="font-medium">Backup disk</span>
      <span class="text-base-content/60 tabular-nums">{formatBytes(disk.free)} free of {formatBytes(disk.total)}</span>
    </h2>
    <div class="mt-2.5 mb-3"><StorageBar {segments} total={disk.total} class="h-2" /></div>
    <ul class="flex flex-col gap-1.5 text-base-content/60">
      {#each segments as segment (segment.key)}
        <li class="flex items-center gap-2">
          <span class={`size-2 shrink-0 rounded-full ${segment.cls}`}></span>
          <span class="min-w-0 flex-1 truncate" title={segment.label}>{segment.label}</span>
          <span class="tabular-nums">{formatBytes(segment.bytes)}</span>
        </li>
      {/each}
    </ul>
  </section>
{/if}
