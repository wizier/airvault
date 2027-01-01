<script lang="ts">
  // The devices and the one open, side by side where there is room; on a phone
  // the list is the home page and a device opens over it. Only what shows is
  // mounted: a device's page reads the device itself.
  import { push, router } from 'svelte-spa-router';
  import { MediaQuery } from 'svelte/reactivity';
  import DevicePage from '../lib/components/DevicePage.svelte';
  import EmptyState from '../lib/components/EmptyState.svelte';
  import PairWizard from '../lib/components/PairWizard.svelte';
  import Sidebar from '../lib/components/Sidebar.svelte';
  import { eventsClient } from '../lib/events.svelte';
  import { devicesStore, statusStore } from '../lib/stores.svelte';

  // Owns the status fetch and the single shared SSE stream, which keeps the
  // device list fresh.
  $effect(() => statusStore.start());
  $effect(() => eventsClient.start());
  $effect(() => devicesStore.start());

  // Neither flips true before something actually fails, so this never flashes
  // during the initial load. The stream is what notices an outage: nothing
  // fetches the status while the page sits open.
  const offline = $derived(statusStore.offline || eventsClient.down);

  const wide = new MediaQuery('min-width: 64rem');
  const asked = $derived(router.location.match(/^\/device\/(.+)$/)?.[1]);
  const devices = $derived(devicesStore.data ?? []);
  const device = $derived(
    asked
      ? devices.find((candidate) => candidate.udid === decodeURIComponent(asked))
      : wide.current
        ? (devices.find((candidate) => !candidate.orphaned) ?? devices[0])
        : undefined,
  );
  const loadError = $derived(devicesStore.loadError('devices_load_failed'));
  // A device absent from the loaded list (unpaired — here or elsewhere — or a
  // stale URL) sends the viewer home; there is no not-found page.
  $effect(() => {
    if (devicesStore.ready && asked && !device) void push('/');
  });

  let pairOpen = $state(false);
  const pair = () => (pairOpen = true);
</script>

{#snippet empty()}
  {#if loadError}
    <EmptyState icon="alert" tone="danger" title="Could not load devices" message={loadError}>
      <button type="button" class="btn btn-neutral" onclick={() => devicesStore.refresh()}>Retry</button>
    </EmptyState>
  {:else if devicesStore.ready}
    <EmptyState
      icon="phone"
      title="Pair your first device"
      message="Connect an iPhone or iPad to this server over USB once. After that it backs up over Wi-Fi."
    >
      <button type="button" class="btn btn-primary" onclick={pair}>Pair device</button>
    </EmptyState>
  {:else}
    <EmptyState
      icon="offline"
      title="AirVault can't be reached"
      message="This page recovers on its own once the server is back."
    />
  {/if}
{/snippet}

<div class="lg:grid lg:grid-cols-[21rem_minmax(0,1fr)]">
  {#if wide.current || !asked}
    <Sidebar {devices} selected={device?.udid} {offline} onpair={pair} {empty} />
  {/if}
  {#if wide.current || asked}
    <main class="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 pb-8 sm:px-8">
      {#if device}
        <!-- Each device gets a fresh page: no selection or error carries over. -->
        {#key device.udid}<DevicePage {device} {offline} />{/key}
      {:else if devicesStore.ready || devicesStore.error}
        {@render empty()}
      {:else}
        <!-- The page's own shape: its header, the backup, the tools. -->
        <div class="h-24 shrink-0"></div>
        <div class="h-80 skeleton rounded-box" aria-hidden="true"></div>
        <div class="mt-3 h-24 skeleton rounded-box" aria-hidden="true"></div>
      {/if}
    </main>
  {/if}
</div>

{#if pairOpen}
  <PairWizard onclose={() => (pairOpen = false)} />
{/if}
