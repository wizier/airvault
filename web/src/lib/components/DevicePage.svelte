<script lang="ts">
  // Each part owns its own state; only the restore flow, opened from two of
  // them, lives here.
  import type { Device } from '../api/devices';
  import { now } from '../clock';
  import { connectionUi, modelDisplayName, osName } from '../device-ui';
  import { relativeTime } from '../format';
  import BackupHero from './BackupHero.svelte';
  import BackupHistory from './BackupHistory.svelte';
  import DeviceBattery from './DeviceBattery.svelte';
  import DeviceMenu from './DeviceMenu.svelte';
  import DeviceTools from './DeviceTools.svelte';
  import Icon from './Icon.svelte';
  import RestoreModal from './RestoreModal.svelte';
  import SettingsTile from './SettingsTile.svelte';
  import StorageTile from './StorageTile.svelte';

  let { device, offline }: {
    device: Device;
    /** The server can't be reached; the page keeps retrying. */
    offline: boolean;
  } = $props();

  const online = $derived(device.connection !== 'offline');
  // A history row preselects its snapshot; the modal mounts fresh per open.
  let restoring = $state<{ preselect: string | null } | null>(null);

  const conn = $derived(connectionUi(device.connection));
  const reach = $derived(
    device.orphaned
      ? 'No longer paired'
      : !device.paired
        ? `${conn.label}, not paired`
        : device.lastSeen && !online
          ? `Offline, seen ${relativeTime(device.lastSeen, $now)}`
          : conn.label,
  );
</script>

<header class="flex h-24 shrink-0 items-center gap-2">
  <a href="#/" class="btn -ml-3 btn-circle btn-ghost lg:hidden" aria-label="All devices"><Icon name="arrowLeft" size={20} /></a>
  <div class="min-w-0 flex-1">
    <h1 class="truncate text-2xl leading-8 font-semibold tracking-tight" title={device.name}>{device.name}</h1>
    <!-- One line at any width: the model gives way first, and its system shows where there is room. -->
    <div class="mt-0.5 flex h-5 items-center gap-4 text-sm whitespace-nowrap">
      <!-- On a phone the sidebar, which says so too, is not beside the page. -->
      {#if offline}<p role="alert" class="font-medium text-warning lg:hidden">Reconnecting…</p>{/if}
      <span class={`flex shrink-0 items-center gap-1.5 ${online ? '' : 'text-base-content/60'} ${offline ? 'max-lg:hidden' : ''}`}>
        <Icon name={conn.icon} size={15} stroke={2} />{reach}
      </span>
      <DeviceBattery {device} />
      <span class="truncate text-base-content/60">{modelDisplayName(device.productType)}</span>
      {#if device.iosVersion}
        <span class="text-base-content/60 max-sm:hidden">{osName(device.productType, device.iosVersion)} {device.iosVersion}</span>
      {/if}
    </div>
  </div>
  <DeviceMenu {device} />
</header>

<div class="@container flex flex-col gap-3">
  <BackupHero {device} onrestore={() => (restoring = { preselect: null })} />
  {#if device.orphaned}
    <p class="px-2 py-1 text-sm text-base-content/60">
      This device is no longer registered here, but its backups are still stored. Keep them to migrate onto a new
      device, or delete them from the menu to free the space.
    </p>
  {:else}
    <DeviceTools {device} />
    <div class="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
      <SettingsTile {device} />
      <StorageTile {device} />
    </div>
  {/if}
  <BackupHistory {device} onrestore={(snapshotId) => (restoring = { preselect: snapshotId })} />
</div>

{#if restoring}
  <RestoreModal {device} preselect={restoring.preselect} onclose={() => (restoring = null)} />
{/if}
