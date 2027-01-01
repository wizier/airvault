import { snapshotsReclaimable } from './api/backups';
import { errMsg } from './api/client';
import { planCleanup, type CleanupDays, type CleanupSettings, type ThinPeriod } from './api/devices';
import { restorePointsOf } from './stores.svelte';

/** The cleanup settings being edited and what they would remove now. Made while
 *  a component initializes, whose life its effects share. */
export class CleanupPlan {
  on = $state(false);
  keepDays = $state<CleanupDays>(14);
  thin = $state<ThinPeriod>('month');

  // The plan stays on screen while the next one loads, so the line doesn't jump.
  #planned = $state.raw<string[] | null>(null);
  loading = $state(false);
  error = $state<string | null>(null);
  /** Bytes the removal frees. It reads every manifest, so it follows the plan
   *  and never holds Save. */
  freed = $state.raw<Promise<number>>();

  #udid: string;
  #preview: boolean;
  listed = $derived.by(() => restorePointsOf(this.#udid));
  // Listed points only: the list may have moved on since the plan. None once a
  // plan fails: the last one was for other settings, and nothing previews it.
  removing = $derived.by(() => {
    if (!this.on || this.error) return [];
    const planned = new Set(this.#planned);
    return this.listed.filter((point) => planned.has(point.snapshotId)).map((point) => point.snapshotId);
  });

  /** Without a preview it only carries the saved settings, and removes nothing. */
  constructor(udid: string, saved: CleanupSettings | undefined, preview: boolean) {
    this.#udid = udid;
    this.#preview = preview;
    if (saved) {
      this.on = saved.enabled;
      this.keepDays = saved.keepDays;
      this.thin = saved.thin;
    }
    if (!preview) return;

    $effect(() => {
      if (!this.on) return;
      const ctrl = new AbortController();
      this.loading = true;
      this.error = null;
      planCleanup(udid, { keepDays: this.keepDays, thin: this.thin }, ctrl.signal)
        .then((next) => (this.#planned = next))
        .catch((err) => {
          if (!ctrl.signal.aborted) this.error = errMsg(err, 'cleanup_plan_failed');
        })
        .finally(() => {
          if (!ctrl.signal.aborted) this.loading = false;
        });
      return () => ctrl.abort();
    });

    $effect(() => {
      if (this.removing.length === 0) return;
      const ctrl = new AbortController();
      this.freed = snapshotsReclaimable(udid, this.removing, ctrl.signal);
      return () => ctrl.abort();
    });
  }

  /** A first plan has loaded. */
  get ready(): boolean {
    return this.#planned !== null;
  }

  /** What the settings remove is not known yet. */
  get pending(): boolean {
    return this.#preview && this.on && (this.loading || !this.ready) && !this.error;
  }

  get settings(): CleanupSettings {
    return { enabled: this.on, keepDays: this.keepDays, thin: this.thin };
  }
}
