<script lang="ts">
  // Mounted while a run is live, so a run that ends takes its dialog with it.
  import type { RunningProgress } from '../api/backups';
  import { cancelRun } from '../api/runs';
  import { RUN_COPY } from '../run-ui';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import Icon from './Icon.svelte';

  let { run }: { run: RunningProgress } = $props();

  const copy = $derived(RUN_COPY[run.kind]);
  let requestedFor = $state<string | null>(null);
  // The confirm dialog belongs to one run: it closes the moment that run ends
  // or starts cancelling.
  let askedFor = $state<string | null>(null);
  const pending = $derived(run.cancelling || requestedFor === run.runId);

  async function cancel(runId: string) {
    requestedFor = runId;
    try {
      await cancelRun(runId);
    } catch (error) {
      // A terminal/cancelling SSE can legitimately beat the HTTP response.
      if (run.cancelling || run.runId !== runId) return;
      requestedFor = null;
      throw error;
    }
  }
</script>

<button
  type="button"
  class="btn border-transparent px-5"
  disabled={pending}
  onclick={() => (askedFor = run.runId)}
  title={copy.stopHint}
>
  {#if pending}<span class="loading loading-spinner loading-xs"></span>Cancelling…{:else}<Icon name="x" size={16} />Cancel…{/if}
</button>

{#if askedFor === run.runId && !run.cancelling}
  {@const runId = run.runId}
  <ConfirmDialog
    title={copy.cancelTitle}
    icon="x"
    confirmLabel={copy.stopLabel}
    busyLabel="Cancelling…"
    cancelLabel="Keep running"
    failureCode="backup_cancel_failed"
    onconfirm={() => cancel(runId)}
    onclose={() => (askedFor = null)}
  >
    <p class="py-3 text-sm text-base-content/70">{copy.stopEffect}</p>
  </ConfirmDialog>
{/if}
