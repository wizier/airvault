<script lang="ts">
  import type { Device } from '../api/devices';
  import { deviceFileSource } from '../api/files';
  import { deviceGallerySource } from '../api/gallery';
  import { liveRun } from '../events.svelte';
  import AppsModal from './AppsModal.svelte';
  import ConsoleModal from './ConsoleModal.svelte';
  import FileBrowser from './FileBrowser.svelte';
  import Gallery from './Gallery.svelte';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';

  let { device }: { device: Device } = $props();

  const reachable = $derived(device.connection !== 'offline');
  const restoreRunning = $derived(liveRun(device.udid)?.kind === 'restore');
  const mediaFiles = $derived(deviceFileSource(device.udid));

  type Tool = 'console' | 'apps' | 'files' | 'media';
  const TOOLS: { id: Tool; icon: IconName; label: string; hint: string; notDuringRestore?: boolean }[] = [
    { id: 'media', icon: 'image', label: 'Media', hint: 'Browse the camera roll', notDuringRestore: true },
    { id: 'files', icon: 'folder', label: 'Files', hint: 'Browse files on the device', notDuringRestore: true },
    { id: 'apps', icon: 'apps', label: 'Apps', hint: 'List installed applications' },
    { id: 'console', icon: 'terminal', label: 'Console', hint: 'Open the live system log' },
  ];
  let open = $state<Tool | null>(null);
  const onclose = () => (open = null);

  function toolBlocked(tool: (typeof TOOLS)[number]): string | null {
    if (!reachable) return 'Device is offline';
    return tool.notDuringRestore && restoreRunning ? 'A restore is running' : null;
  }
</script>

<div class="grid grid-cols-2 gap-2 min-[22rem]:grid-cols-4 sm:gap-3">
  {#each TOOLS as tool (tool.id)}
    {@const blocked = toolBlocked(tool)}
    <button
      type="button"
      class="flex h-24 cursor-pointer flex-col justify-between rounded-box bg-base-100 p-3 text-left text-[0.8125rem] font-medium sm:p-4 transition-colors enabled:hover:bg-base-300 disabled:cursor-not-allowed disabled:text-base-content/35 sm:text-base"
      disabled={blocked !== null}
      onclick={() => (open = tool.id)}
      title={blocked ?? tool.hint}
    >
      <Icon name={tool.icon} size={22} />
      {tool.label}
    </button>
  {/each}
</div>

<!-- Rendered only while open so each open is a fresh instance: modal state
     (buffered log, search, notices) resets by remount, not by hand-clearing. -->
{#if open === 'console'}
  <ConsoleModal udid={device.udid} name={device.name} {onclose} />
{:else if open === 'apps'}
  <AppsModal {device} {onclose} />
{:else if open === 'files'}
  <FileBrowser
    source={mediaFiles}
    title={`Files on ${device.name}`}
    subtitle="Photos, videos and files on the device (DCIM, Recordings, …)"
    rootLabel="Files"
    {onclose}
  />
{:else if open === 'media'}
  <Gallery source={deviceGallerySource(device.udid)} title={`Media on ${device.name}`} {onclose} />
{/if}
