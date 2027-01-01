<script lang="ts">
  // The cleanup of the automatic-tasks window, with a preview of what it removes.
  import { CLEANUP_DAY_PRESETS } from '../api/devices';
  import type { CleanupPlan } from '../cleanup-plan.svelte';
  import { formatBytes } from '../format';
  import { CLEANUP_THIN } from '../schedule-ui';
  import { restorePointsStore } from '../stores.svelte';
  import AutomaticTask from './AutomaticTask.svelte';
  import CleanupTimeline from './CleanupTimeline.svelte';
  import ErrorLine from './ErrorLine.svelte';
  import Icon from './Icon.svelte';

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
  <div class="flex flex-col gap-1">
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span>Keep every backup from the last</span>
      <select
        class="select w-20 select-sm"
        bind:value={plan.keepDays}
        {disabled}
        aria-label="How many of the last days to keep every backup from"
      >
        {#each CLEANUP_DAY_PRESETS as count (count)}
          <option value={count}>{count}</option>
        {/each}
      </select>
      <span>days</span>
    </div>
    <p class="text-xs text-base-content/60">If the {noun} stops backing up, its last backups are kept</p>
  </div>

  <div class="flex flex-col gap-1">
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span>Older backups:</span>
      <select class="select w-44 select-sm" bind:value={plan.thin} {disabled} aria-label="What to keep of older backups">
        {#each Object.entries(CLEANUP_THIN) as [period, copy] (period)}
          <option value={period}>{copy.label}</option>
        {/each}
      </select>
    </div>
    <p class="text-xs text-base-content/60">{CLEANUP_THIN[plan.thin].hint}</p>
  </div>

  {#if plan.error}
    <ErrorLine error={plan.error} size="xs" />
  {:else if !plan.ready || !restorePointsStore.ready}
    <p class="flex items-center gap-2 text-xs text-base-content/60">
      <span class="loading loading-spinner loading-xs"></span>
      Working out which backups stay…
    </p>
  {:else if total > 0}
    <div class="flex flex-col gap-2 transition-opacity" class:opacity-60={plan.loading}>
      <CleanupTimeline points={plan.listed} remove={new Set(plan.removing)} />
      <p class="flex items-start gap-1.5">
        <Icon name="info" size={14} class="mt-0.5 shrink-0" />
        {#if removing === 0}
          <span>Nothing to remove yet: all {total} backups stay.</span>
        {:else}
          <span>
            Keeps {total - removing} of {total} backups and removes {removing}.
            {#await plan.freed}
              <span class="text-base-content/60">Calculating space freed…</span>
            {:then bytes}
              Frees about <span class="font-medium tabular-nums">{formatBytes(bytes)}</span>.
            {:catch}{/await}
          </span>
        {/if}
      </p>
    </div>
  {/if}
</AutomaticTask>
