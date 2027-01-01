<script lang="ts">
  // The page's one big statement: when the device was last backed up. Color
  // means safe: it fills the panel while all is well, drains when the last
  // backup failed or is damaged, and comes in with a run as far as that is.
  import { startBackup, startVerify } from '../api/backups';
  import { errMsg } from '../api/client';
  import type { Device } from '../api/devices';
  import { now } from '../clock';
  import { deviceNoun, deviceScreen, osName } from '../device-ui';
  import { errorText, type ErrorTextKey } from '../error-text';
  import { liveRun } from '../events.svelte';
  import { formatBytes, formatDateTime, relativeTime } from '../format';
  import { blockedReason, lastBackupFailure, runDetail, stageUi } from '../run-ui';
  import { restorePointsOf, restorePointsStore } from '../stores.svelte';
  import CancelRun from './CancelRun.svelte';
  import DeviceFrame from './DeviceFrame.svelte';
  import ErrorLine from './ErrorLine.svelte';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';

  let { device, onrestore }: {
    device: Device;
    /** Open the restore flow with the default snapshot. */
    onrestore: () => void;
  } = $props();

  const live = $derived(liveRun(device.udid));
  const noun = $derived(deviceNoun(device.productType));
  const blocked = $derived(blockedReason(device, live));
  let starting = $state<'backup' | 'verify' | null>(null); // its request is in flight
  let actionError = $state<string | null>(null);
  async function start(kind: 'backup' | 'verify', failureCode: ErrorTextKey) {
    starting = kind;
    actionError = null;
    try {
      await (kind === 'backup' ? startBackup(device.udid) : startVerify(device.udid));
    } catch (error) {
      actionError = errMsg(error, failureCode);
    } finally {
      starting = null;
    }
  }

  $effect(() => restorePointsStore.start());
  const points = $derived(restorePointsOf(device.udid));
  const latest = $derived(points.at(0)); // they come the latest first
  // The list knows of a deletion before the device does.
  const backedUp = $derived(restorePointsStore.ready && !latest ? undefined : device.lastBackup);
  const hasRestoreSource = $derived((restorePointsStore.data ?? []).some((source) => !source.damage));
  // ISO times in UTC sort as they happen.
  const verifiedAt = $derived(points.flatMap((point) => point.verifiedAt ?? []).sort().at(-1));

  const title = $derived(live ? stageUi(live.stage, live.kind) : 'Backed up');
  const headline = $derived(
    live
      ? `${live.progress}%`
      : backedUp
        ? relativeTime(backedUp, $now)
        : latest
          ? 'None usable'
          : 'Never',
  );
  // Apart from one another by room alone, so they wrap anywhere without a loose separator.
  const facts = $derived.by((): { icon?: IconName; text: string }[] => {
    if (live) return runDetail(live, noun).map((text) => ({ text }));
    if (!latest) return [];
    return [
      { text: latest.sizeBytes ? formatBytes(latest.sizeBytes) : '' },
      { text: latest.iosVersion ? `${osName(device.productType, latest.iosVersion)} ${latest.iosVersion}` : '' },
      latest.encrypted ? { icon: 'lock' as const, text: 'Encrypted' } : { icon: 'unlocked' as const, text: 'Not encrypted' },
      { icon: 'shield' as const, text: verifiedAt ? `Verified ${relativeTime(verifiedAt, $now)}` : '' },
    ].filter((fact) => fact.text);
  });

  const damaged = $derived(points.filter((point) => point.damage).length);
  const failure = $derived(lastBackupFailure(device, live));
  const safe = $derived(!!backedUp && !failure && !damaged);
  const filled = $derived(live ? live.progress : safe ? 100 : 0);

  // The server keeps each kind's last terminal error until its next run.
  const problems = $derived.by(() => {
    const { restore, verify } = device.lastRunErrors ?? {};
    return [
      actionError,
      !live && restore && errorText(restore, 'restore_failed'),
      !live && !restore && verify && errorText(verify, 'verify_failed'),
      failure && `Last attempt failed. ${failure}`,
      damaged > 0 &&
        (damaged === points.length
          ? 'No restore point is intact, so the next backup will be a full one; delete the damaged ones to free their space'
          : "Damaged restore points can't be restored or downloaded; delete them or check again"),
    ].filter((text) => !!text) as string[];
  });
</script>

{#snippet statement()}
  <p class="text-lg font-medium @xl:text-xl">{title}</p>
  <p class="mt-1 text-[clamp(2.25rem,12.5cqi,3rem)] leading-none font-semibold tracking-tighter tabular-nums @xl:text-6xl @3xl:text-8xl">{headline}</p>
  <ul class="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium tabular-nums @xl:mt-5 @xl:text-base">
    {#each facts as { icon, text } (text)}
      <li class="flex items-center gap-1.5">{#if icon}<Icon name={icon} size={16} stroke={2} class="shrink-0" />{/if}{text}</li>
    {/each}
  </ul>
{/snippet}

{#snippet button(label: string, cls: string, disabled: boolean, hint: string, busy: boolean, onclick: () => void)}
  <button type="button" class={`btn px-3 disabled:opacity-50 @xl:px-5 ${cls}`} disabled={disabled || starting !== null} title={hint} {onclick}>
    {#if busy}<span class="loading loading-spinner loading-xs"></span>{/if}{label}
  </button>
{/snippet}

<!-- Sized by its own width, which the sidebar takes from. The words keep clear of the device on the right. -->
<section class="@container relative h-80 overflow-hidden rounded-[2rem] bg-base-100" title={live ? undefined : formatDateTime(backedUp)}>
  <div class="absolute inset-0 p-6 pr-32 @xl:p-9 @xl:pr-60 @3xl:pr-88">{@render statement()}</div>
  <!-- The same words in the fill's own ink, cut where the color ends. -->
  <div
    class="absolute inset-0 bg-primary p-6 pr-32 text-primary-content transition-[clip-path] duration-700 ease-out motion-reduce:transition-none @xl:p-9 @xl:pr-60 @3xl:pr-88"
    style:clip-path={`inset(0 ${100 - filled}% 0 0)`}
    aria-hidden="true"
  >
    {@render statement()}
  </div>

  <!-- As high as an iPhone where it fits; an iPad, wider, gives up height instead. -->
  <div class="absolute top-6 right-6 [--hero-height:11rem] [--hero-width:5.5rem] @xl:top-9 @xl:right-12 @xl:[--hero-height:22rem] @xl:[--hero-width:11rem] @3xl:[--hero-width:18rem]">
    <DeviceFrame
      udid={device.udid}
      productType={device.productType}
      connection={device.connection}
      lockScreen={device.lockScreen}
      height={`min(var(--hero-height), var(--hero-width) / ${deviceScreen(device.productType).ratio})`}
    />
  </div>

  <div class="absolute inset-x-6 bottom-6 flex flex-wrap gap-1.5 @xl:inset-x-9 @xl:bottom-9 @xl:gap-2">
    {#if live}
      <CancelRun run={live} />
    {:else}
      <!-- A device that is gone can be neither backed up nor restored. -->
      {#if !device.orphaned}
        {@render button('Back up now', 'btn-neutral', !device.paired, !device.paired ? `Pair the ${noun} over USB first` : blocked ? 'The device is offline. The backup starts as soon as it comes back' : 'Update the stored backup (incremental)', starting === 'backup', () => start('backup', 'backup_start_failed'))}
        {#if hasRestoreSource}
          {@render button('Restore…', 'border-transparent disabled:bg-base-200 disabled:text-base-content', !!blocked, blocked ?? `Put a stored backup onto this ${noun}`, false, onrestore)}
        {/if}
      {/if}
      {#if points.length > 0}
        {@render button('Verify', 'border-transparent disabled:bg-base-200 disabled:text-base-content', false, 'Check every stored file against its checksum and mark the restore points with damaged files', starting === 'verify', () => start('verify', 'verify_start_failed'))}
      {/if}
    {/if}
  </div>
</section>

{#if problems.length > 0}
  <div class="flex flex-col gap-1.5 px-2 py-1">
    {#each problems as problem (problem)}<ErrorLine error={problem} />{/each}
  </div>
{/if}
