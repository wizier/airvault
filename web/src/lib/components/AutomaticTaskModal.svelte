<script lang="ts" module>
  export type Task = 'backup' | 'cleanup' | 'verify';

  export const TASKS: Record<Task, string> = {
    backup: 'Automatic backup',
    cleanup: 'Cleanup',
    verify: 'Integrity check',
  };
</script>

<script lang="ts">
  // One automatic task's settings. The server saves all three as one, so the
  // other two go back as they were.
  import { untrack } from 'svelte';
  import {
    AUTO_BACKUP_PRESETS,
    AUTO_VERIFY_PRESETS,
    setAutomaticTasks,
    type AutoBackupDays,
    type AutoVerifyDays,
    type Device,
  } from '../api/devices';
  import { CleanupPlan } from '../cleanup-plan.svelte';
  import { deviceNoun } from '../device-ui';
  import { errorText } from '../error-text';
  import { AUTO_BACKUP_EVERY, AUTO_VERIFY_EVERY } from '../schedule-ui';
  import { deleteRestorePoints, restorePointsStore } from '../stores.svelte';
  import { Submit } from '../submit.svelte';
  import AutomaticTask from './AutomaticTask.svelte';
  import CleanupTask from './CleanupTask.svelte';
  import ErrorLine from './ErrorLine.svelte';
  import Modal from './Modal.svelte';
  import ScheduleFields, { scheduleForm, scheduleSettings, windowInvalid } from './ScheduleFields.svelte';

  let { device, task, onclose }: { device: Device; task: Task; onclose: () => void } = $props();

  const noun = $derived(deviceNoun(device.productType));

  let modal: Modal;
  // Seeded once from the settings at open: a refetch must not reset the form.
  const { udid, name, paired, autoBackup, cleanup, autoVerify } = untrack(() => device);

  let backup = $state(scheduleForm<AutoBackupDays>(autoBackup, { everyDays: 1, start: '19:00', end: '23:00' }));
  let verify = $state(scheduleForm<AutoVerifyDays>(autoVerify, { everyDays: 7, start: '02:00', end: '06:00' }));

  // It previews only the cleanup being edited: no other task's Save removes backups.
  const plan = new CleanupPlan(udid, cleanup, untrack(() => task) === 'cleanup');

  const submit = new Submit('automatic_tasks_save_failed');

  $effect(() => restorePointsStore.start());

  // Saving removes what the preview shows the way deleting selected restore
  // points does; after that, each backup applies the settings.
  let deleting = $state(false);
  let deleteError = $state<string | null>(null);
  const busy = $derived(submit.busy || deleting);

  async function save() {
    if (windowInvalid(backup) || windowInvalid(verify)) {
      submit.code = 'invalid_auto_window';
      return;
    }
    const ids = plan.removing;
    deleteError = null;
    const saved = await submit.run((signal) =>
      setAutomaticTasks(
        udid,
        {
          autoBackup: scheduleSettings(backup),
          cleanup: plan.settings,
          autoVerify: scheduleSettings(verify),
        },
        signal,
      ),
    );
    if (!saved) return;
    if (ids.length > 0) {
      deleting = true;
      try {
        await deleteRestorePoints(udid, ids);
      } catch {
        deleteError = errorText('cleanup_remove_failed');
        return;
      } finally {
        deleting = false;
      }
    }
    modal.close();
  }
</script>

<Modal bind:this={modal} title={TASKS[task]} subtitle={name} size="medium" locked={busy} {onclose}>
  <div class="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pt-5">
    {#if task === 'backup'}
      <AutomaticTask
        title="Back up automatically"
        hint={paired
          ? `Starts when you unlock the ${noun} at home on Wi-Fi. iOS asks for the passcode each time.`
          : `Pair the ${noun} over USB first`}
        bind:on={backup.on}
        disabled={busy || !paired}
      >
        <ScheduleFields
          presets={AUTO_BACKUP_PRESETS}
          labels={AUTO_BACKUP_EVERY}
          bind:form={backup}
          timeZone={autoBackup?.timeZone}
          disabled={busy || !paired}
        />
      </AutomaticTask>
    {:else if task === 'cleanup'}
      <CleanupTask {plan} {noun} disabled={busy} />
    {:else}
      <AutomaticTask
        title="Check integrity automatically"
        hint={`Doesn't need the ${noun}. While it runs, this ${noun} can't back up, restore or download.`}
        bind:on={verify.on}
        disabled={busy}
      >
        <ScheduleFields
          presets={AUTO_VERIFY_PRESETS}
          labels={AUTO_VERIFY_EVERY}
          bind:form={verify}
          timeZone={autoVerify?.timeZone}
          disabled={busy}
        />
      </AutomaticTask>
    {/if}
  </div>

  <ErrorLine error={submit.failure ?? deleteError} className="mt-3 shrink-0" />

  {#snippet actions()}
    <button type="button" class="btn btn-ghost" disabled={busy} onclick={() => modal.close()}>Cancel</button>
    <button
      type="button"
      class={`btn ${plan.removing.length > 0 ? 'btn-error' : 'btn-primary'}`}
      disabled={busy || plan.pending}
      onclick={save}
    >
      {#if busy}
        <span class="loading loading-spinner loading-xs"></span>
        {deleting ? 'Removing…' : 'Saving…'}
      {:else}
        {plan.removing.length > 0 ? `Save and remove ${plan.removing.length}` : 'Save'}
      {/if}
    </button>
  {/snippet}
</Modal>
