<script lang="ts">
  // The disk in iPhone Storage's order. Until the phone has counted photos and
  // apps, the used part is one block; then Other is what the counts leave out.
  import type { HardwareInfo, StorageUsage } from '../api/devices';
  import { formatBytes } from '../format';

  let { hw, total, free, usage, counting }: {
    hw: HardwareInfo;
    total: number;
    free: number;
    usage: StorageUsage | null;
    /** The phone is still counting, which takes seconds. */
    counting: boolean;
  } = $props();

  const segments = $derived.by(() => {
    const ios = total - (hw.diskDataCapacity ?? total);
    const photos = usage?.photos ?? 0;
    const apps = usage?.apps ?? 0;
    return [
      { label: 'Apps', bytes: apps, cls: 'bg-base-content' },
      { label: 'Photos', bytes: photos, cls: 'bg-base-content/60' },
      { label: 'iOS', bytes: ios, cls: 'bg-base-content/35' },
      { label: photos + apps > 0 ? 'Other' : 'Used', bytes: Math.max(total - free - ios - photos - apps, 0), cls: 'bg-base-content/20' },
    ].filter((segment) => segment.bytes > 0);
  });
</script>

<div class="flex h-3 gap-0.5 overflow-hidden rounded-full bg-base-content/8">
  {#each segments as segment (segment.label)}
    <div class={segment.cls} style:width={`${(segment.bytes / total) * 100}%`}></div>
  {/each}
</div>
<ul class="mt-4 flex h-11 flex-wrap content-start gap-x-5 gap-y-1 overflow-hidden text-sm text-base-content/60 tabular-nums">
  {#each segments as segment (segment.label)}
    <li class="flex items-center gap-2">
      <span class={`size-2 rounded-full ${segment.cls}`}></span>{segment.label} {formatBytes(segment.bytes, 1000)}
    </li>
  {/each}
  {#if counting && !usage}<li>Counting photos and apps…</li>{/if}
</ul>
