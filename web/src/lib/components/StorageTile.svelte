<script lang="ts">
  import { errMsg } from '../api/client';
  import type { Device } from '../api/devices';
  import { formatBytes, formatDiskCapacity } from '../format';
  import { hardwareResources, storageResources } from '../stores.svelte';
  import ErrorLine from './ErrorLine.svelte';
  import HardwareModal from './HardwareModal.svelte';
  import StorageBar from './StorageBar.svelte';

  let { device }: { device: Device } = $props();

  const reachable = $derived(device.connection !== 'offline');
  const res = $derived(hardwareResources.for(device.udid));
  const usage = $derived(storageResources.for(device.udid));
  $effect(() => {
    if (reachable) return res.start();
  });
  $effect(() => {
    if (reachable) return usage.start();
  });
  const hw = $derived(res.data);
  // The whole disk, as iPhone Settings counts it: the iOS partition is used space.
  const total = $derived(hw?.diskTotalCapacity || hw?.diskDataCapacity);

  let detailsOpen = $state(false);
</script>

<!-- As high as the settings beside it, whatever the device has answered yet. -->
<section class="flex min-h-72 flex-col rounded-box bg-base-100 p-6">
  <div class="flex h-6 items-center justify-between">
    <h2 class="font-medium">Storage</h2>
    <button type="button" class="btn -mr-3 btn-ghost btn-sm" onclick={() => (detailsOpen = true)}>Hardware details</button>
  </div>
  {#if hw && total && hw.diskDataAvailable !== undefined}
    <p class="mt-5 text-5xl leading-none font-semibold tracking-tighter tabular-nums">{formatBytes(hw.diskDataAvailable, 1000)}</p>
    <p class="mt-2 text-sm text-base-content/60">free of {formatDiskCapacity(total)}</p>
    <div class="mt-auto"><StorageBar {hw} {total} free={hw.diskDataAvailable} usage={usage.data} counting={usage.loading} /></div>
  {:else if res.error}
    <ErrorLine error={errMsg(res.error, 'hardware_query_failed')} className="mt-5" />
    <button type="button" class="btn mt-3 self-start btn-sm btn-neutral" onclick={() => res.refresh()}>Try again</button>
  {:else if reachable && !hw}
    <div class="mt-5 h-12 w-40 skeleton" aria-hidden="true"></div>
    <div class="mt-auto h-3 skeleton rounded-full" aria-hidden="true"></div>
  {:else}
    <p class="mt-5 text-sm text-base-content/60">
      {reachable ? 'The device did not report its storage' : 'Connect the device over Wi-Fi or USB to read its storage'}
    </p>
  {/if}
</section>

{#if detailsOpen}
  <HardwareModal {device} onclose={() => (detailsOpen = false)} />
{/if}
