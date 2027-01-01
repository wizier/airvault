<script lang="ts">
  // A restore point: opening it browses what it holds, its menu does the rest.
  import type { RestorePoint } from '../api/backups';
  import type { Device } from '../api/devices';
  import { now } from '../clock';
  import { deviceNoun, newerIOS, osName } from '../device-ui';
  import { liveRun } from '../events.svelte';
  import { formatBytes, formatDateTime, formatDuration, relativeTime } from '../format';
  import { blockedReason } from '../run-ui';
  import Icon from './Icon.svelte';
  import Menu from './Menu.svelte';

  let { point, device, downloading, selected, onselect, onrestore, onbrowse, ondownload, ondelete }: {
    point: RestorePoint;
    device: Device;
    /** The snapshot whose download is being checked, of any row. */
    downloading: string | null;
    /** Whether it is ticked; null outside selection mode, when it opens and has its menu. */
    selected: boolean | null;
    onselect: (on: boolean) => void;
    onrestore: () => void;
    onbrowse: () => void;
    ondownload: () => void;
    ondelete: () => void;
  } = $props();

  const noun = $derived(deviceNoun(device.productType));
  const live = $derived(liveRun(device.udid));
  const os = $derived(osName(device.productType, point.iosVersion));
  const tooNew = $derived(newerIOS(point.iosVersion, device.iosVersion));
  const damage = $derived(
    point.damage === 'manifest_unreadable'
      ? 'Damaged, its list of files no longer reads. It can only be deleted'
      : point.damage
        ? `Damaged, ${point.damagedFiles ?? 0} of its files no longer read from disk. It can only be deleted`
        : null,
  );
  const items = $derived([
    {
      icon: 'restore' as const,
      label: `Restore to this ${noun}…`,
      onclick: onrestore,
      blocked: damage ?? blockedReason(device, live),
      title: tooNew ? `Newer than ${os} ${device.iosVersion} on the ${noun}. Update it to restore` : undefined,
    },
    {
      icon: 'download' as const,
      label: 'Download Finder backup',
      onclick: ondownload,
      blocked: damage ?? (downloading ? 'Another download is starting' : null),
      title: `About ${formatBytes(point.sizeBytes)}`,
    },
    null,
    {
      icon: 'trash' as const,
      label: 'Delete…',
      onclick: ondelete,
      danger: true,
      blocked: live && 'Another operation is running on this device',
    },
  ]);
</script>

{#snippet content()}
  <span class="min-w-0 flex-1">
    <span class="flex items-center gap-2 font-medium">
      {relativeTime(point.created, $now)}
      {#if point.unlocked}
        <span title="Unlocked, no password needed" class="text-base-content/60"><Icon name="unlocked" size={14} /></span>
      {/if}
    </span>
    {#if damage}
      <span class="line-clamp-2 text-sm text-error">{damage}</span>
    {:else}
      <span class="block truncate text-sm text-base-content/60">
        {formatDateTime(point.created)}
        <span class="max-sm:hidden">
          {#if point.iosVersion}· {os} {point.iosVersion}{/if}
          {#if point.started}· took {formatDuration(point.started, point.created)}{/if}
        </span>
      </span>
    {/if}
  </span>
  <span class="shrink-0 text-right tabular-nums">
    <span class="block font-medium">{formatBytes(point.sizeBytes)}</span>
    {#if point.transferredBytes !== null}
      <span class="block text-sm text-base-content/60" title={`Payload received from the ${noun} during this backup`}>
        +{formatBytes(point.transferredBytes)}
      </span>
    {/if}
  </span>
{/snippet}

<li class="flex min-h-17 items-center gap-1 pr-2">
  {#if selected !== null}
    <label class="flex min-w-0 flex-1 cursor-pointer items-center gap-4 rounded-2xl py-2 pl-4 transition-colors hover:bg-base-300">
      {@render content()}
      <span class="flex size-10 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          class="checkbox checkbox-sm"
          checked={selected}
          aria-label="Select restore point"
          onchange={(event) => onselect(event.currentTarget.checked)}
        />
      </span>
    </label>
  {:else}
    <button
      type="button"
      class="flex min-w-0 flex-1 items-center gap-4 rounded-2xl py-2 pr-3 pl-4 text-left transition-colors enabled:cursor-pointer enabled:hover:bg-base-300"
      disabled={damage !== null}
      title={damage ? undefined : 'Browse what this backup holds'}
      onclick={onbrowse}
    >
      {@render content()}
    </button>
    {#if downloading === point.snapshotId}
      <span class="flex size-10 items-center justify-center"><span class="loading loading-spinner loading-xs"></span></span>
    {:else}
      <Menu label={`Actions for the backup from ${formatDateTime(point.created)}`} {items} />
    {/if}
  {/if}
</li>
