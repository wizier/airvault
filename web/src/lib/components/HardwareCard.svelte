<script lang="ts">
  import { errMsg } from '../api/client';
  import { hardwareResources, storageResources } from '../stores.svelte';
  import { formatBytes, formatDiskCapacity } from '../format';
  import Icon from './Icon.svelte';

  let { udid, reachable }: { udid: string; reachable: boolean } = $props();

  const res = $derived(hardwareResources.for(udid));
  const storage = $derived(storageResources.for(udid));
  $effect(() => {
    if (reachable) return res.start();
  });
  $effect(() => {
    if (reachable) return storage.start();
  });
  const refresh = () => {
    void res.refresh();
    void storage.refresh();
  };
  const hw = $derived(res.data);
  const loading = $derived(res.loading);
  const error = $derived(res.error ? errMsg(res.error, 'hardware_query_failed') : null);

  // The whole disk, as iPhone Settings counts it: the iOS partition is used space.
  const diskTotal = $derived(hw?.diskTotalCapacity || hw?.diskDataCapacity);
  const diskUsed = $derived(
    diskTotal && hw?.diskDataAvailable !== undefined ? diskTotal - hw.diskDataAvailable : null,
  );
  type Segment = { label: string; bytes: number; share: number; cls: string };

  // The whole disk in iPhone Storage's order and colors. Until the phone has
  // counted photos and apps, the used part is one block; then Other is what the
  // counts leave out.
  const segments = $derived.by((): Segment[] => {
    if (!hw?.diskDataCapacity || !diskTotal || diskUsed === null) return [];
    const ios = diskTotal - hw.diskDataCapacity;
    const photos = storage.data?.photos ?? 0;
    const apps = storage.data?.apps ?? 0;
    return [
      { label: 'Apps', bytes: apps, cls: 'storage-apps' },
      { label: 'Photos', bytes: photos, cls: 'storage-photos' },
      { label: 'iOS', bytes: ios, cls: 'storage-ios' },
      { label: photos || apps ? 'Other' : 'Used', bytes: Math.max(diskUsed - ios - photos - apps, 0), cls: 'storage-other' },
      { label: 'Free', bytes: diskTotal - diskUsed, cls: 'storage-free' },
    ]
      .filter((segment) => segment.bytes > 0)
      .map((segment) => ({ ...segment, share: segment.bytes / diskTotal }));
  });

  type Row = { label: string; value: string; mono?: boolean; secret?: boolean; cls?: string };

  const celsius = (centi: number) => `${(centi / 100).toFixed(1)} °C`;
  const volts = (mv: number) => `${(mv / 1000).toFixed(2)} V`;
  const amps = (ma: number) => `${(ma / 1000).toFixed(2)} A`;

  const batteryRows = $derived.by(() => {
    const rows: Row[] = [];
    if (!hw) return rows;
    const push = (label: string, value: string, cls = '') => rows.push({ label, value, cls: `tabular-nums ${cls}` });
    const health = hw.batteryHealthPct;
    if (health) push('Health', `${health}%`, `font-medium ${health <= 79 ? 'text-warning' : ''}`);
    if (hw.batteryCycles) push('Cycles', `${hw.batteryCycles}`);
    if (hw.batteryMaxCapacity) push('Capacity', `${hw.batteryMaxCapacity} mAh`);
    if (hw.batteryTemperature) push('Temp', celsius(hw.batteryTemperature));
    if (hw.batteryVoltageMv) push('Voltage', volts(hw.batteryVoltageMv));
    // Charge/discharge power in watts (P = V·I) — more meaningful than raw mA.
    // Positive = charging into the cell, negative = discharging.
    const watts = hw.batteryAmperageMa && hw.batteryVoltageMv
      ? (hw.batteryVoltageMv / 1000) * (hw.batteryAmperageMa / 1000)
      : 0;
    if (Math.abs(watts) >= 0.05) {
      push(watts > 0 ? 'Charging' : 'Draw', `${watts > 0 ? '+' : '−'}${Math.abs(watts).toFixed(1)} W`, watts > 0 ? 'text-success' : '');
    }
    if (hw.chargerWatts) push('Charger', `${hw.chargerWatts} W${hw.chargerWireless ? ' wireless' : ''}`);
    return rows;
  });

  const lifetimeRows = $derived.by(() => {
    const rows: Row[] = [];
    if (!hw) return rows;
    const push = (label: string, value: string) => rows.push({ label, value, cls: 'tabular-nums' });
    if (hw.batteryLifetimeMaxTemp) push('Max temp', celsius(hw.batteryLifetimeMaxTemp));
    if (hw.batteryLifetimeMinTemp) push('Min temp', celsius(hw.batteryLifetimeMinTemp));
    if (hw.batteryLifetimeAvgTemp) push('Avg temp', celsius(hw.batteryLifetimeAvgTemp));
    if (hw.batteryMaxChargeCurrentMa) push('Peak charge', amps(hw.batteryMaxChargeCurrentMa));
    if (hw.batteryMaxDischargeCurrentMa) push('Peak draw', amps(hw.batteryMaxDischargeCurrentMa));
    if (hw.batteryMaxPackVoltageMv) push('Max voltage', volts(hw.batteryMaxPackVoltageMv));
    if (hw.batteryMinPackVoltageMv) push('Min voltage', volts(hw.batteryMinPackVoltageMv));
    const hours = hw.batteryOperatingHours;
    if (hours) push('Operating time', hours < 48 ? `${hours} h` : `${Math.round(hours / 24)} d`);
    return rows;
  });

  const idRows = $derived.by(() => {
    const rows: Row[] = [];
    if (!hw) return rows;
    const push = (label: string, value: string | undefined, mono = false, secret = false) => {
      if (value) rows.push({ label, value, mono, secret });
    };
    push('Model ID', hw.productType, true);
    push('Model', hw.modelNumber, true);
    push('Board', hw.hardwareModel, true);
    push('Region', hw.region, true);
    push('OS build', hw.buildVersion, true);
    push('Serial', hw.serial, true, true);
    push('Phone number', hw.phoneNumber, true, true);
    push('Time zone', hw.timeZone);
    push('Wi-Fi MAC', hw.wifiMac, true, true);
    push('Bluetooth MAC', hw.bluetoothMac, true, true);
    // A single SIM flows into the same identity grid so Carrier/IMEI line up
    // with the columns above; two+ SIMs render as titled sub-blocks instead.
    if ((hw.sims?.length ?? 0) === 1) {
      push('Carrier', hw.sims![0].carrier);
      push('IMEI', hw.sims![0].imei, true, true);
    }
    return rows;
  });

  const sims = $derived(hw?.sims ?? []);

  const hasBattery = $derived(batteryRows.length > 0 || lifetimeRows.length > 0 || !!hw?.batterySerial);
  const hasIdentity = $derived(idRows.length > 0 || sims.length > 0);

  // Masked until revealed so shoulder-surfing or screenshots don't leak the
  // IMEI or phone number.
  let revealed = $state(false);
</script>

<div class="card bg-base-100 shadow-sm">
  <div class="card-body gap-4 p-5">
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-sm font-semibold">Storage &amp; hardware</h2>
      <button
        type="button"
        class="btn btn-outline btn-sm"
        disabled={!reachable || loading}
        onclick={refresh}
        title={!reachable ? 'Device is offline' : 'Re-read from the device'}
      >
        {#if loading}
          <span class="loading loading-spinner loading-xs"></span>
        {:else}
          <Icon name="refresh" size={13} />
        {/if}
        Refresh
      </button>
    </div>

    {#if error}
      <div class="flex items-center justify-between gap-3">
        <span class="flex items-center gap-2 text-sm text-error"><Icon name="alert" size={15} /> {error}</span>
        <button type="button" class="btn btn-ghost btn-sm" disabled={!reachable} onclick={refresh}>Retry</button>
      </div>
    {:else if !hw}
      <p class="text-sm text-base-content/50">
        {reachable ? 'Reading from the device…' : 'Connect the device (Wi-Fi or USB) to read hardware info.'}
      </p>
    {:else}
      {#if diskTotal && diskUsed !== null}
        <div class="flex flex-col gap-1.5">
          <div class="flex items-baseline justify-between text-sm">
            <span class="font-medium">Storage</span>
            <span class="text-xs text-base-content/60">
              {formatBytes(diskUsed, 1000)} of {formatDiskCapacity(diskTotal)} used · {formatBytes(hw.diskDataAvailable, 1000)} free
            </span>
          </div>
          <div class="flex h-5 w-full gap-px">
            {#each segments as segment (segment.label)}
              <div
                class={`tooltip basis-0 first:rounded-s-md last:rounded-e-md ${segment.cls}`}
                style:flex-grow={segment.share}
                data-tip={`${segment.label} · ${formatBytes(segment.bytes, 1000)}`}
              ></div>
            {/each}
          </div>
          <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-base-content/60">
            {#each segments.filter((segment) => segment.label !== 'Free') as segment (segment.label)}
              <span class="flex items-center gap-1.5">
                <span class={`size-2.5 rounded-full ${segment.cls}`}></span>
                {segment.label}
              </span>
            {/each}
            {#if storage.loading}
              <span class="flex items-center gap-1.5">
                <span class="loading loading-spinner loading-xs"></span>
                Counting photos and apps…
              </span>
            {/if}
          </div>
        </div>
      {/if}

      {#snippet row(r: Row)}
        <div class="flex items-center justify-between gap-2">
          <span class="text-base-content/60">{r.label}</span>
          {#if r.secret && !revealed}
            <span class="font-mono text-xs text-base-content/40">••••••</span>
          {:else}
            <span class={`${r.mono ? 'font-mono text-xs' : ''} ${r.secret ? 'select-all' : ''} ${r.cls ?? ''} truncate`}>{r.value}</span>
          {/if}
        </div>
      {/snippet}

      {#if hasBattery || hasIdentity}
        <details class="collapse collapse-arrow">
          <summary class="collapse-title px-0 text-sm font-medium after:end-1">Battery &amp; identity</summary>
          <div class="collapse-content flex flex-col px-0">
            {#if hasBattery}
              <div class="flex flex-col gap-1.5">
                <span class="text-sm font-medium">Battery</span>
                <div class="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                  {#each batteryRows as r (r.label)}{@render row(r)}{/each}
                </div>
                {#if lifetimeRows.length > 0}
                  <span class="text-xs font-medium text-base-content/50">Lifetime</span>
                  <div class="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                    {#each lifetimeRows as r (r.label)}{@render row(r)}{/each}
                  </div>
                {/if}
                {#if hw.batterySerial}
                  <div class="text-sm">{@render row({ label: 'Serial', value: hw.batterySerial, mono: true, secret: true })}</div>
                {/if}
              </div>
            {/if}

            {#if hasBattery && hasIdentity}
              <div class="divider"></div>
            {/if}

            {#if hasIdentity}
              <div class="flex flex-col gap-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-sm font-medium">Identity</span>
                  <button
                    type="button"
                    class="btn btn-outline btn-xs"
                    aria-pressed={revealed}
                    onclick={() => (revealed = !revealed)}
                  >
                    <Icon name={revealed ? 'eyeOff' : 'eye'} size={14} />
                    {revealed ? 'Hide IDs' : 'Reveal IDs'}
                  </button>
                </div>
                {#if idRows.length > 0}
                  <div class="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    {#each idRows as r (r.label)}{@render row(r)}{/each}
                  </div>
                {/if}

                {#if sims.length > 1}
                  <div class="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                    {#each sims as sim, i (i)}
                      <div class="flex flex-col gap-1">
                        <span class="text-xs font-medium text-base-content/50">
                          SIM {i + 1}{sim.slot ? ` · ${sim.slot}` : ''}
                        </span>
                        <div class="flex flex-col gap-y-1 border-l border-base-300 pl-3 text-sm">
                          {#if sim.carrier}{@render row({ label: 'Carrier', value: sim.carrier })}{/if}
                          {#if sim.imei}{@render row({ label: 'IMEI', value: sim.imei, mono: true, secret: true })}{/if}
                        </div>
                      </div>
                    {/each}
                  </div>
                {/if}
              </div>
            {/if}
          </div>
        </details>
      {/if}
    {/if}
  </div>
</div>
