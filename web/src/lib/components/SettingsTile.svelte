<script lang="ts">
  // What holds for every backup of the device: each row says how it stands and
  // opens where it is changed. What is off is dimmed.
  import type { Device } from '../api/devices';
  import { now } from '../clock';
  import { deviceNoun } from '../device-ui';
  import { liveRun } from '../events.svelte';
  import { blockedReason } from '../run-ui';
  import { autoBackupStatus, autoVerifyStatus, cleanupStatus, type SettingStatus } from '../schedule-ui';
  import AutomaticTaskModal, { TASKS, type Task } from './AutomaticTaskModal.svelte';
  import BackupPasswordModal, { type PasswordMode } from './BackupPasswordModal.svelte';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';

  let { device }: { device: Device } = $props();

  const blocked = $derived(blockedReason(device, liveRun(device.udid)));
  let passwordMode = $state<PasswordMode | null>(null);
  let task = $state<Task | null>(null);

  const encryption = $derived<SettingStatus>(
    device.encrypted
      ? { value: 'On', detail: `Password set on the ${deviceNoun(device.productType)}` }
      : { value: null, detail: 'No passwords or Health data' },
  );
  const tasks = $derived<{ id: Task; icon: IconName; status: SettingStatus }[]>([
    { id: 'backup', icon: 'clock', status: autoBackupStatus(device.autoBackup, $now) },
    { id: 'cleanup', icon: 'trash', status: cleanupStatus(device.cleanup) },
    { id: 'verify', icon: 'shield', status: autoVerifyStatus(device.autoVerify, $now) },
  ]);
</script>

<!-- The name, how it stands and the arrow share one line, whatever is below. A row that can't open shows no arrow. -->
{#snippet row(icon: IconName, label: string, { value, detail, held }: SettingStatus, onclick: () => void, blocked: string | null = null)}
  <button
    type="button"
    class="grid w-full grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-x-4 rounded-2xl px-4 py-3 text-left transition-colors enabled:cursor-pointer enabled:hover:bg-base-300"
    disabled={blocked !== null}
    title={blocked}
    {onclick}
  >
    <Icon name={icon} size={20} class={value ? '' : 'text-base-content/35'} />
    <span class="flex items-center gap-1.5">
      <span class="mr-auto font-medium">{label}</span>
      <span class={`text-sm whitespace-nowrap ${held ? 'text-warning' : value ? '' : 'text-base-content/60'}`}>{value ?? 'Off'}</span>
      <Icon name="chevronRight" size={16} class={`-mr-1 shrink-0 text-base-content/60 ${blocked === null ? '' : 'invisible'}`} />
    </span>
    <span class="col-start-2 text-sm text-pretty text-base-content/60">{detail}</span>
  </button>
{/snippet}

<section class="rounded-box bg-base-100 p-2" aria-label="Backup settings">
  {@render row(
    device.encrypted ? 'lock' : 'unlocked',
    'Encryption',
    encryption,
    () => (passwordMode = device.encrypted ? 'change' : 'enable'),
    blocked,
  )}
  {#each tasks as { id, icon, status } (id)}
    {@render row(icon, TASKS[id], status, () => (task = id))}
  {/each}
</section>

<!-- Mounted fresh per open: per-open form state resets by remount. -->
{#if passwordMode !== null}
  <BackupPasswordModal {device} mode={passwordMode} onclose={() => (passwordMode = null)} />
{/if}
{#if task !== null}
  <AutomaticTaskModal {device} {task} onclose={() => (task = null)} />
{/if}
