<script lang="ts">
  import { errMsg } from '../api/client';
  import type { Device } from '../api/devices';
  import { formatBytes, formatDiskCapacity } from '../format';
  import { hardwareResources, storageResources } from '../stores.svelte';
  import ErrorLine from './ErrorLine.svelte';
  import HardwareModal from './HardwareModal.svelte';
  import StorageBar, { type StorageSegment } from './StorageBar.svelte';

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

  // In iPhone Storage's order. Until the phone has counted photos and apps, the
  // used part is one block; then Other is what the counts leave out.
  const segments = $derived.by((): StorageSegment[] => {
    if (!hw || !total) return [];
    const ios = total - (hw.diskDataCapacity ?? total);
    const photos = usage.data?.photos ?? 0;
    const apps = usage.data?.apps ?? 0;
    const other = Math.max(total - (hw.diskDataAvailable ?? 0) - ios - photos - apps, 0);
    return [
      { key: 'apps', label: 'Apps', bytes: apps, cls: 'bg-base-content' },
      { key: 'photos', label: 'Photos', bytes: photos, cls: 'bg-base-content/60' },
      { key: 'ios', label: 'iOS', bytes: ios, cls: 'bg-base-content/35' },
      { key: 'other', label: photos + apps > 0 ? 'Other' : 'Used', bytes: other, cls: 'bg-base-content/20' },
    ].filter((segment) => segment.bytes > 0);
  });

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
    <div class="mt-auto">
      <StorageBar {segments} {total} />
      <ul class="mt-4 flex h-11 flex-wrap content-start gap-x-5 gap-y-1 overflow-hidden text-sm text-base-content/60 tabular-nums">
        {#each segments as segment (segment.key)}
          <li class="flex items-center gap-2">
            <span class={`size-2 rounded-full ${segment.cls}`}></span>{segment.label} {formatBytes(segment.bytes, 1000)}
          </li>
        {/each}
        {#if usage.loading && !usage.data}<li>Counting photos and apps…</li>{/if}
      </ul>
    </div>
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
