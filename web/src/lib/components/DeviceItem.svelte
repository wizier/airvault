<script lang="ts">
  // A device in the sidebar: what it looks like and how its backups stand.
  import type { Device } from '../api/devices';
  import { now } from '../clock';
  import { connectionUi } from '../device-ui';
  import { liveRun } from '../events.svelte';
  import { formatDateTime, relativeTime } from '../format';
  import { lastBackupFailure, stageUi } from '../run-ui';
  import DeviceFrame from './DeviceFrame.svelte';
  import Icon from './Icon.svelte';
  import ProgressBar from './ProgressBar.svelte';

  let { device, selected }: { device: Device; selected: boolean } = $props();

  const live = $derived(liveRun(device.udid));
  const conn = $derived(connectionUi(device.connection));
  const trouble = $derived(
    lastBackupFailure(device, live)
      ? 'Last backup failed'
      : device.damagedPoints
        ? `${device.damagedPoints} damaged`
        : null,
  );
</script>

<a
  href={`#/device/${encodeURIComponent(device.udid)}`}
  aria-current={selected ? 'page' : undefined}
  class={`flex h-21 shrink-0 items-center gap-4 rounded-box px-4 transition-colors ${selected ? 'bg-base-100' : 'hover:bg-base-100/60'}`}
>
  <span class="flex w-11 shrink-0 justify-center">
    <DeviceFrame
      udid={device.udid}
      productType={device.productType}
      connection={device.connection}
      lockScreen={device.lockScreen}
      height="3.75rem"
    />
  </span>
  <span class="min-w-0 flex-1">
    <span class="block truncate font-medium" title={device.name}>{device.name}</span>
    {#if live}
      <span class="flex justify-between gap-2 text-sm">
        <span class="truncate text-base-content/60">{stageUi(live.stage, live.kind)}</span>
        {#if live.progress}<span class="font-medium text-primary tabular-nums">{live.progress}%</span>{/if}
      </span>
      <ProgressBar value={live.progress || null} label="Progress" class="mt-1.5 h-1 w-full" />
    {:else}
      <span class={`block truncate text-sm ${trouble ? 'text-error' : 'text-base-content/60'}`} title={formatDateTime(device.lastBackup)}>
        {trouble ?? (device.lastBackup ? `Backed up ${relativeTime(device.lastBackup, $now)}` : 'Not backed up')}
      </span>
    {/if}
  </span>
  {#if !device.orphaned}
    <span title={conn.label} class={device.connection === 'offline' ? 'text-base-content/35' : 'text-base-content/80'}>
      <Icon name={conn.icon} size={16} />
    </span>
  {/if}
</a>
