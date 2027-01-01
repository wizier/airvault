<script lang="ts">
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
  import Icon from './Icon.svelte';
  import Modal from './Modal.svelte';
  import ScheduleFields, { scheduleForm, scheduleSettings, windowInvalid } from './ScheduleFields.svelte';

  let { device, onclose }: { device: Device; onclose: () => void } = $props();

  const noun = $derived(deviceNoun(device.productType));

  let modal: Modal;
  // Seeded once from the settings at open: a refetch must not reset the form.
  const { udid, name, paired, autoBackup, cleanup, autoVerify } = untrack(() => device);

  let backup = $state(scheduleForm<AutoBackupDays>(autoBackup, { everyDays: 1, start: '19:00', end: '23:00' }));
  let verify = $state(scheduleForm<AutoVerifyDays>(autoVerify, { everyDays: 7, start: '02:00', end: '06:00' }));

  const plan = new CleanupPlan(udid, cleanup);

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

<Modal bind:this={modal} title={`Automatic tasks of ${name}`} size="medium" locked={busy} {onclose}>
  <div class="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 py-3 outline-none">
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

    <CleanupTask {plan} {noun} disabled={busy} />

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
  </div>

  <ErrorLine error={submit.failure ?? deleteError} className="mt-1 shrink-0" />

  {#snippet actions()}
    <button type="button" class="btn btn-ghost" disabled={busy} onclick={() => modal.close()}>Cancel</button>
    <button
      type="button"
      class={`btn ${plan.removing.length > 0 ? 'btn-error' : 'btn-primary'}`}
      disabled={busy || (plan.on && (plan.loading || !plan.ready) && !plan.error)}
      onclick={save}
    >
      {#if busy}
        <span class="loading loading-spinner loading-xs"></span>
        {deleting ? 'Removing…' : 'Saving…'}
      {:else}
        <Icon name="clock" size={15} />
        {plan.removing.length > 0 ? `Save and remove ${plan.removing.length}` : 'Save'}
      {/if}
    </button>
  {/snippet}
</Modal>
