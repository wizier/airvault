<script lang="ts">
  import type { Device } from '../api/devices';
  import { osName } from '../device-ui';
  import { batteryRows, identityRows, lifetimeRows, type HardwareRow } from '../hardware-rows';
  import { hardwareResources, storageResources } from '../stores.svelte';
  import Icon from './Icon.svelte';
  import Modal from './Modal.svelte';

  let { device, onclose }: { device: Device; onclose: () => void } = $props();

  const reachable = $derived(device.connection !== 'offline');
  const res = $derived(hardwareResources.for(device.udid));
  const system = $derived<HardwareRow[]>(
    device.iosVersion ? [{ label: 'System', value: `${osName(device.productType, device.iosVersion)} ${device.iosVersion}` }] : [],
  );
  const groups = $derived(
    [
      { title: 'Battery', rows: res.data ? batteryRows(res.data) : [] },
      { title: 'Battery lifetime', rows: res.data ? lifetimeRows(res.data) : [] },
      { title: 'Identity', rows: [...system, { label: 'UDID', value: device.udid, mono: true }, ...(res.data ? identityRows(res.data) : [])] },
    ].filter((group) => group.rows.length > 0),
  );

  // Masked until revealed so shoulder-surfing or screenshots don't leak the
  // IMEI or phone number.
  let revealed = $state(false);

  function refresh() {
    void res.refresh();
    void storageResources.for(device.udid).refresh();
  }
</script>

{#snippet line(r: HardwareRow)}
  <div class="flex min-h-11 items-center justify-between gap-4 px-4">
    <dt class="shrink-0 text-base-content/60">{r.label}</dt>
    {#if r.secret && !revealed}
      <dd class="text-base-content/60">••••••</dd>
    {:else}
      <dd class={`min-w-0 text-right break-all tabular-nums ${r.mono ? 'font-mono text-xs select-all' : ''} ${r.cls ?? ''}`}>{r.value}</dd>
    {/if}
  </div>
{/snippet}

<Modal title="Hardware" subtitle={device.name} closable size="tall" class="gap-5" {onclose}>
  {#snippet headerActions()}
    <button
      type="button"
      class="btn btn-square btn-ghost btn-sm"
      aria-pressed={revealed}
      title={revealed ? 'Hide IDs' : 'Reveal IDs'}
      aria-label="Reveal IDs"
      onclick={() => (revealed = !revealed)}
    >
      <Icon name={revealed ? 'eyeOff' : 'eye'} size={16} />
    </button>
    <button
      type="button"
      class="btn btn-square btn-ghost btn-sm"
      disabled={!reachable || res.loading}
      title={reachable ? 'Re-read from the device' : 'Device is offline'}
      aria-label="Re-read from the device"
      onclick={refresh}
    >
      {#if res.loading}<span class="loading loading-spinner loading-xs"></span>{:else}<Icon name="refresh" size={16} />{/if}
    </button>
  {/snippet}

  <div class="-mx-1 flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-1 text-sm">
    {#each groups as group (group.title)}
      <section>
        <h4 class="mb-2 font-medium">{group.title}</h4>
        <dl class="divide-y divide-base-300/60 rounded-box bg-base-200">
          {#each group.rows as r (r.label)}{@render line(r)}{/each}
        </dl>
      </section>
    {/each}
  </div>
</Modal>
