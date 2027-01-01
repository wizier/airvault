<script lang="ts">
  import { powerDevice, type Device } from '../api/devices';
  import { deviceNoun } from '../device-ui';
  import ConfirmDialog from './ConfirmDialog.svelte';

  let { device, action, ondone, onclose }: {
    device: Device;
    action: 'restart' | 'shutdown';
    /** Says what happens next, once the device took the request. */
    ondone: (notice: string) => void;
    onclose: () => void;
  } = $props();

  const noun = $derived(deviceNoun(device.productType));
  const restart = $derived(action === 'restart');

  async function confirm() {
    await powerDevice(device.udid, action);
    ondone(
      restart
        ? `Restarting — the ${noun} drops offline and comes back in a couple of minutes`
        : 'Shutting down — plug it into power or a computer to turn it back on',
    );
  }
</script>

<ConfirmDialog
  title={restart ? `Restart ${device.name}?` : `Shut down ${device.name}?`}
  icon="power"
  confirmLabel={restart ? 'Restart' : 'Shut down'}
  busyLabel="Asking…"
  confirmClass={restart ? 'btn-warning' : 'btn-error'}
  failureCode="power_request_failed"
  onconfirm={confirm}
  {onclose}
>
  <p class="py-3 text-sm text-base-content/70">
    {#if restart}
      The {noun} reboots immediately and drops offline for a couple of minutes. Unsaved state in open apps may be lost —
      exactly like holding the power button.
    {:else}
      The {noun} powers off and stays offline until it's turned back on by hand (or plugged into power). Remote backups
      stop until then.
    {/if}
  </p>
</ConfirmDialog>
