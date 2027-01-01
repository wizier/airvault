<script lang="ts">
  // What holds for every backup of the device: each row says how it stands and
  // opens where it is changed.
  import type { Device } from '../api/devices';
  import { now } from '../clock';
  import { deviceNoun } from '../device-ui';
  import { liveRun } from '../events.svelte';
  import { blockedReason } from '../run-ui';
  import { autoBackupStatus, autoVerifyStatus, cleanupStatus } from '../schedule-ui';
  import AutomaticTasksModal from './AutomaticTasksModal.svelte';
  import BackupPasswordModal, { type PasswordMode } from './BackupPasswordModal.svelte';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';
  import Menu from './Menu.svelte';

  let { device }: { device: Device } = $props();

  const blocked = $derived(blockedReason(device, liveRun(device.udid)));
  let passwordMode = $state<PasswordMode | null>(null);
  let tasksOpen = $state(false);

  const backup = $derived(autoBackupStatus(device.autoBackup, $now));
  const verify = $derived(autoVerifyStatus(device.autoVerify, $now));
  const tasks = $derived<{ icon: IconName; label: string; text: string | null }[]>([
    { icon: 'clock', label: 'Automatic backup', text: backup && `${backup.schedule} · ${backup.next}` },
    { icon: 'trash', label: 'Cleanup', text: cleanupStatus(device.cleanup) },
    { icon: 'shield', label: 'Integrity check', text: verify && `${verify.schedule} · ${verify.next}` },
  ]);
</script>

{#snippet row(icon: IconName, label: string, text: string)}
  <Icon name={icon} size={20} class="shrink-0 text-base-content/60" />
  <span class="min-w-0 flex-1">
    <span class="block font-medium">{label}</span>
    <span class="line-clamp-2 text-sm text-base-content/60" title={text}>{text}</span>
  </span>
{/snippet}

<section class="rounded-box bg-base-100 p-2" aria-label="Backup settings">
  <div class="flex min-h-17 items-center gap-4 pl-4">
    {@render row(
      device.encrypted ? 'lock' : 'unlocked',
      'Encryption',
      device.encrypted ? `On, password set on the ${deviceNoun(device.productType)}` : 'Off: no passwords or Health data',
    )}
    {#if device.encrypted}
      <Menu
        label="Encryption"
        items={[
          { icon: 'key', label: 'Change password…', onclick: () => (passwordMode = 'change'), blocked },
          { icon: 'unlocked', label: 'Turn off…', onclick: () => (passwordMode = 'disable'), blocked },
        ]}
      />
    {:else}
      <button type="button" class="btn mr-2 btn-sm btn-neutral" disabled={!!blocked} title={blocked} onclick={() => (passwordMode = 'enable')}>
        Turn on…
      </button>
    {/if}
  </div>
  {#each tasks as task (task.label)}
    <button
      type="button"
      class="flex min-h-17 w-full cursor-pointer items-center gap-4 rounded-2xl px-4 py-2 text-left transition-colors hover:bg-base-300"
      onclick={() => (tasksOpen = true)}
    >
      {@render row(task.icon, task.label, task.text ?? 'Off')}
      <Icon name="chevronRight" size={16} class="shrink-0 text-base-content/60" />
    </button>
  {/each}
</section>

<!-- Mounted fresh per open: per-open form state resets by remount. -->
{#if passwordMode !== null}
  <BackupPasswordModal {device} mode={passwordMode} onclose={() => (passwordMode = null)} />
{/if}
{#if tasksOpen}
  <AutomaticTasksModal {device} onclose={() => (tasksOpen = false)} />
{/if}
