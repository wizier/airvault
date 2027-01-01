<script lang="ts">
  // The device's power, then what can't be taken back.
  import { errMsg } from '../api/client';
  import { powerDevice, type Device } from '../api/devices';
  import { deviceNoun } from '../device-ui';
  import { liveRun } from '../events.svelte';
  import { blockedReason } from '../run-ui';
  import { deleteAllBackups, unpair } from '../stores.svelte';
  import { autoDismiss } from '../timers.svelte';
  import Alert from './Alert.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import EraseDialog from './EraseDialog.svelte';
  import Menu, { type MenuItem } from './Menu.svelte';
  import PowerDialog from './PowerDialog.svelte';

  let { device }: { device: Device } = $props();

  const noun = $derived(deviceNoun(device.productType));

  type Action = 'restart' | 'shutdown' | 'unpair' | 'deleteBackups' | 'erase';
  let action = $state<Action | null>(null);
  let alsoDelete = $state(false);
  const close = () => (action = null);

  const open = (next: Action) => () => {
    action = next;
    alsoDelete = false;
  };

  const items = $derived.by((): (MenuItem | null)[] => {
    const blocked = blockedReason(device, liveRun(device.udid));
    const offline = device.connection === 'offline';
    const deleteItem: MenuItem = { icon: 'trash', label: 'Delete backups…', onclick: open('deleteBackups'), danger: true };
    if (device.orphaned) return [deleteItem];
    return [
      { icon: 'refresh', label: 'Restart…', onclick: open('restart'), blocked },
      { icon: 'moon', label: 'Sleep', onclick: sleepDevice, blocked },
      { icon: 'power', label: 'Shut down…', onclick: open('shutdown'), blocked },
      null,
      { icon: 'offline', label: 'Unpair device…', onclick: open('unpair') },
      deleteItem,
      ...(device.paired
        ? [{ icon: 'alert', label: `Erase ${noun}…`, onclick: open('erase'), danger: true, blocked: offline ? `Connect the ${noun} (Wi-Fi or USB) to erase it` : null } as const]
        : []),
    ];
  });

  let notice = $state<{ tone: 'info' | 'error'; text: string } | null>(null);
  autoDismiss(() => notice, () => (notice = null));

  async function sleepDevice() {
    try {
      await powerDevice(device.udid, 'sleep');
      notice = { tone: 'info', text: `Asked the ${noun} to sleep` };
    } catch (error) {
      notice = { tone: 'error', text: errMsg(error, 'sleep_request_failed') };
    }
  }
</script>

<Menu label="Device actions" {items} />

<!-- Over the page, which it must not push down and back up. -->
{#if notice}
  <div class="toast toast-center z-30 w-full max-w-md whitespace-normal">
    <Alert tone={notice.tone} icon={notice.tone === 'info' ? 'info' : 'alert'} class="border-base-300 bg-base-100">{notice.text}</Alert>
  </div>
{/if}

{#if action === 'restart' || action === 'shutdown'}
  <PowerDialog {device} {action} ondone={(text) => (notice = { tone: 'info', text })} onclose={close} />
{:else if action === 'erase'}
  <EraseDialog {device} onclose={close} />
{:else if action === 'unpair'}
  <ConfirmDialog
    title={`Unpair ${device.name}?`}
    icon="offline"
    confirmLabel="Unpair"
    busyLabel="Working…"
    failureCode="device_action_failed"
    onconfirm={() => unpair(device.udid, alsoDelete)}
    onclose={close}
  >
    <p class="py-3 text-sm text-base-content/70">
      The {noun} is told to forget this AirVault host, and the device is removed from AirVault
      either way. If it can't be reached right now, clear the trust on the {noun} later via
      Settings → General → Transfer or Reset → Reset Location &amp; Privacy. To back it up
      again, you'll pair over USB from scratch.
    </p>
    <label class="label cursor-pointer gap-3 rounded-box bg-base-200 p-4">
      <input type="checkbox" class="checkbox checkbox-sm checkbox-error" bind:checked={alsoDelete} />
      <span class="text-sm">
        Also delete this device's stored backups
        <span class="text-base-content/60">(can't be undone)</span>
      </span>
    </label>
  </ConfirmDialog>
{:else if action === 'deleteBackups'}
  <ConfirmDialog
    title={`Delete backups of ${device.name}?`}
    icon="trash"
    confirmLabel="Delete backups"
    busyLabel="Working…"
    failureCode="device_action_failed"
    onconfirm={() => deleteAllBackups(device)}
    onclose={close}
  >
    <p class="py-3 text-sm text-base-content/70">
      {#if device.orphaned}
        Deletes every stored backup of this {noun}, and it leaves the list. This can't be undone.
      {:else}
        Deletes all restore points for this device. The device stays in AirVault and can be backed up
        again manually. This can't be undone.
      {/if}
    </p>
  </ConfirmDialog>
{/if}
