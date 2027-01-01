<script lang="ts">
  // A menu of what the restore point holds; each view opens on top of it. A
  // backup the server holds locked asks for the password alone, and no password
  // closes it all. One locked later, for idleness, shows as a view's error.
  import { onMount } from 'svelte';
  import { backupFiles, backupGallerySource, listBackupComponents, type BackupComponent } from '../api/backup-contents';
  import type { RestorePoint } from '../api/backups';
  import { ApiError, errMsg } from '../api/client';
  import type { Device } from '../api/devices';
  import { deviceNoun, osName } from '../device-ui';
  import { formatBytes, formatDateTime } from '../format';
  import BackupCalls from './BackupCalls.svelte';
  import BackupContacts from './BackupContacts.svelte';
  import BackupMessages from './BackupMessages.svelte';
  import BackupNotes from './BackupNotes.svelte';
  import BackupPasswords from './BackupPasswords.svelte';
  import ErrorLine from './ErrorLine.svelte';
  import FileBrowser from './FileBrowser.svelte';
  import Gallery from './Gallery.svelte';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';
  import Modal from './Modal.svelte';
  import UnlockBackupModal from './UnlockBackupModal.svelte';

  let { point, device, onclose }: {
    point: RestorePoint;
    device: Device;
    onclose: () => void;
  } = $props();

  const COMPONENTS: Record<BackupComponent, { icon: IconName; title: string; description: string }> = {
    photos: { icon: 'image', title: 'Photos', description: 'Photos, videos and Live Photos by month and album' },
    notes: { icon: 'notes', title: 'Notes', description: 'Notes by folder; locked ones stay locked' },
    files: { icon: 'folder', title: 'Files', description: 'Documents from the Files app, by folder' },
    messages: { icon: 'messages', title: 'Messages', description: 'iMessage, SMS and RCS chats with attachments' },
    whatsapp: { icon: 'chat', title: 'WhatsApp', description: 'Chats, groups, photos, voice and documents' },
    calls: { icon: 'call', title: 'Calls', description: 'Phone, FaceTime and app calls' },
    contacts: { icon: 'contacts', title: 'Contacts', description: 'Names, phone numbers and emails' },
    passwords: { icon: 'key', title: 'Passwords', description: 'Saved Wi-Fi networks, app and site passwords' },
  };

  let components = $state<BackupComponent[] | null>(null);
  let error = $state<string | null>(null);
  let locked = $state(false);
  let open = $state<BackupComponent | null>(null);
  const ctrl = new AbortController();
  const created = $derived(`Restore point from ${formatDateTime(point.created)}`);
  const version = $derived(point.iosVersion && ` · ${osName(device.productType, point.iosVersion)} ${point.iosVersion}`);
  // The server answers at once whether an encrypted backup is unlocked: until
  // then nothing shows, so a locked one shows only the password prompt.
  const showMenu = $derived(!locked && (components !== null || error !== null || !point.encrypted));

  async function load(): Promise<void> {
    error = null;
    try {
      components = await listBackupComponents(point.snapshotId, ctrl.signal);
    } catch (err) {
      if (ctrl.signal.aborted) return;
      if (err instanceof ApiError && err.code === 'backup_locked') locked = true;
      else error = errMsg(err, 'backup_unlock_failed');
    }
  }

  onMount(() => {
    void load();
    return () => ctrl.abort();
  });
</script>

{#if locked}
  <UnlockBackupModal
    {point}
    onclose={(unlocked) => {
      if (!unlocked) return onclose();
      locked = false;
      void load();
    }}
  />
{:else if showMenu}
  <Modal
    title={`Backup of ${device.name}`}
    subtitle={`${formatDateTime(point.created)} · ${formatBytes(point.sizeBytes)}${version ?? ''} · ${point.encrypted ? 'encrypted' : 'not encrypted'}`}
    closable
    size="tall"
    class="gap-3"
    {onclose}
  >
    {#if !point.encrypted}
      <p class="text-sm text-base-content/60">Saved passwords, Wi-Fi and call history are only kept in encrypted backups. Turn on a backup password to include them.</p>
    {/if}
    {#if error}
      <ErrorLine {error} variant="alert" />
      <button type="button" class="btn self-start btn-ghost btn-sm" onclick={load}>Try again</button>
    {:else if components === null}
      <p class="flex items-center gap-2 text-sm text-base-content/60">
        <span class="loading loading-spinner loading-sm"></span>
        Opening the backup…
      </p>
    {:else}
      <ul class="min-h-0 divide-y divide-base-300/60 overflow-auto rounded-box bg-base-200">
        {#each components as component (component)}
          {@const view = COMPONENTS[component]}
          <li>
            <button
              type="button"
              class="flex w-full items-center gap-4 px-4 py-2.5 text-left transition-colors hover:bg-base-300/40"
              onclick={() => (open = component)}
            >
              <Icon name={view.icon} size={20} class="shrink-0 text-primary" />
              <span class="min-w-0 flex-1">
                <span class="block text-sm font-medium">{view.title}</span>
                <span class="block truncate text-xs text-base-content/60">{view.description}</span>
              </span>
              <Icon name="chevronRight" size={16} class="shrink-0 text-base-content/60" />
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </Modal>
{/if}

{#if open}
  {@const view = {
    title: `${COMPONENTS[open].title} in the backup of ${device.name}`,
    subtitle: created,
    onclose: () => (open = null),
  }}
  {@const snapshotId = point.snapshotId}
  {#if open === 'photos'}
    <Gallery source={backupGallerySource(snapshotId)} rescan={false} {...view} />
  {:else if open === 'messages' || open === 'whatsapp'}
    <BackupMessages {snapshotId} app={open} {...view} />
  {:else if open === 'notes'}
    <BackupNotes {snapshotId} {...view} />
  {:else if open === 'contacts'}
    <BackupContacts {snapshotId} {...view} />
  {:else if open === 'calls'}
    <BackupCalls {snapshotId} {...view} />
  {:else if open === 'passwords'}
    <BackupPasswords {snapshotId} {...view} />
  {:else if open === 'files'}
    <FileBrowser source={backupFiles(snapshotId, 'files')} rootLabel={`On My ${deviceNoun(device.productType)}`} loadingText="Reading the backup…" {...view} />
  {/if}
{/if}
