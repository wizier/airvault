<script lang="ts">
  import type { Snippet } from 'svelte';
  import { push } from 'svelte-spa-router';
  import type { Device } from '../api/devices';
  import { logout } from '../api/session';
  import { devicesStore, statusStore } from '../stores.svelte';
  import Alert from './Alert.svelte';
  import BackupDisk from './BackupDisk.svelte';
  import DeviceItem from './DeviceItem.svelte';
  import Icon from './Icon.svelte';
  import ThemeToggle from './ThemeToggle.svelte';

  let { devices, selected, offline, onpair, empty }: {
    devices: Device[];
    /** The UDID of the one open. */
    selected?: string;
    /** The server can't be reached; the page keeps retrying. */
    offline: boolean;
    onpair: () => void;
    /** What shows without devices on a phone, where no page is beside the list. */
    empty: Snippet;
  } = $props();

  const phones = $derived(devices.filter((device) => !device.orphaned));
  // Backups whose phone is gone stay visible, so stored data never lingers
  // unnoticed.
  const orphans = $derived(devices.filter((device) => device.orphaned));

  const muxer = $derived(statusStore.data?.muxer);
  const appVersion = import.meta.env.VITE_APP_VERSION ?? 'dev';

  async function signOut() {
    try {
      await logout();
    } finally {
      push('/login');
    }
  }
</script>

<aside class="sticky top-0 flex h-dvh flex-col border-base-300/70 lg:border-r">
  <div class="flex h-24 shrink-0 items-center justify-between pr-4 pl-6">
    <a href="#/" class="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
      <Icon name="restore" size={22} stroke={2} class="text-primary" />
      AirVault
    </a>
    <div class="flex">
      <button type="button" class="btn btn-circle btn-ghost" title="Pair device" aria-label="Pair device" onclick={onpair}>
        <Icon name="plus" size={20} />
      </button>
      <ThemeToggle />
    </div>
  </div>

  <div class="flex min-h-0 flex-1 flex-col overflow-y-auto px-3">
    <nav class="flex flex-col gap-1" aria-label="Devices">
      {#each phones as device (device.udid)}
        <DeviceItem {device} selected={device.udid === selected} />
      {/each}
      {#if orphans.length > 0}
        <h2 class="mt-6 mb-1 px-4 text-sm text-base-content/60">Backups without a device</h2>
        {#each orphans as device (device.udid)}
          <DeviceItem {device} selected={device.udid === selected} />
        {/each}
      {/if}
    </nav>
    {#if devices.length === 0}
      {#if devicesStore.ready || devicesStore.error}
        <div class="flex flex-1 lg:hidden">{@render empty()}</div>
      {:else}
        {#each [1, 2] as item (item)}<div class="mb-1 h-21 shrink-0 skeleton rounded-box" aria-hidden="true"></div>{/each}
      {/if}
    {/if}
    <!-- At the bottom while there is room, after the devices once they scroll. -->
    {#if devicesStore.ready}<div class="mt-auto pt-8 pb-3"><BackupDisk {devices} /></div>{/if}
  </div>

  {#if muxer && !muxer.up}
    <Alert tone="warning" title="USB/Wi-Fi is unavailable" class="mx-3 mb-2 bg-base-100 text-sm">
      netmuxd isn't answering, so devices can't be reached. AirVault reconnects on its own.
      {#if muxer.error}<p class="mt-1 font-mono text-xs break-all">{muxer.error}</p>{/if}
    </Alert>
  {:else if muxer?.wifiBlocked}
    <Alert tone="warning" title="Wi-Fi devices can't be found" class="mx-3 mb-2 bg-base-100 text-sm">
      Another service on this server holds the mDNS port (UDP 5353), so only USB works. Turn off mDNS in that
      service, then restart AirVault.
    </Alert>
  {/if}

  <footer class="flex h-16 shrink-0 items-center justify-between gap-2 pr-4 pl-6 text-sm text-base-content/60">
    {#if offline}
      <span role="alert" class="font-medium text-warning" title="Can't reach the AirVault backend. Retrying automatically.">
        Reconnecting…
      </span>
    {:else}
      <span class="truncate tabular-nums" title={`AirVault ${appVersion}`}>
        {muxer?.up ? `USB ${muxer.usb} · Wi-Fi ${muxer.wifi}` : appVersion}
      </span>
    {/if}
    <button type="button" class="btn btn-circle btn-ghost" title="Sign out" aria-label="Sign out" onclick={signOut}>
      <Icon name="logout" size={18} />
    </button>
  </footer>
</aside>
