<script lang="ts">
  // The cleanup's settings, with a preview of what they remove.
  import { CLEANUP_DAY_PRESETS } from '../api/devices';
  import type { CleanupPlan } from '../cleanup-plan.svelte';
  import { formatBytes } from '../format';
  import { CLEANUP_THIN } from '../schedule-ui';
  import { restorePointsStore } from '../stores.svelte';
  import AutomaticTask from './AutomaticTask.svelte';
  import CleanupTimeline from './CleanupTimeline.svelte';
  import ErrorLine from './ErrorLine.svelte';

  let { plan, noun, disabled }: { plan: CleanupPlan; noun: string; disabled: boolean } = $props();

  const removing = $derived(plan.removing.length);
  const total = $derived(plan.listed.length);
</script>

<AutomaticTask
  title="Remove old backups automatically"
  hint="Runs after each backup. Damaged backups are never removed."
  bind:on={plan.on}
  {disabled}
>
  <div class="px-4 py-2">
    <label class="flex min-h-10 items-center justify-between gap-4">
      <span>Keep every backup for</span>
      <select class="select w-28" bind:value={plan.keepDays} {disabled}>
        {#each CLEANUP_DAY_PRESETS as count (count)}
          <option value={count}>{count} days</option>
        {/each}
      </select>
    </label>
    <p class="mt-1 text-sm text-base-content/60">If the {noun} stops backing up, its last backups are kept</p>
  </div>

  <div class="px-4 py-2">
    <label class="flex min-h-10 items-center justify-between gap-4">
      <span>Older backups</span>
      <select class="select w-44" bind:value={plan.thin} {disabled}>
        {#each Object.entries(CLEANUP_THIN) as [period, copy] (period)}
          <option value={period}>{copy.label}</option>
        {/each}
      </select>
    </label>
    <p class="mt-1 text-sm text-base-content/60">{CLEANUP_THIN[plan.thin].hint}</p>
  </div>

  {#if plan.error}
    <div class="p-4"><ErrorLine error={plan.error} /></div>
  {:else if !plan.ready || !restorePointsStore.ready}
    <p class="flex items-center gap-2 p-4 text-sm text-base-content/60">
      <span class="loading loading-spinner loading-xs"></span>
      Working out which backups stay…
    </p>
  {:else if total > 0}
    <div class="flex flex-col gap-3 p-4 transition-opacity" class:opacity-60={plan.loading}>
      <CleanupTimeline points={plan.listed} remove={new Set(plan.removing)} />
      <p class="text-sm">
        {#if removing === 0}
          Nothing to remove yet, all {total} backups stay.
        {:else}
          Keeps {total - removing} of {total} backups and removes {removing}.
          {#await plan.freed}
            <span class="text-base-content/60">Calculating space freed…</span>
          {:then bytes}
            Frees about <span class="font-medium tabular-nums">{formatBytes(bytes)}</span>.
          {:catch}{/await}
        {/if}
      </p>
    </div>
  {/if}
</AutomaticTask>
