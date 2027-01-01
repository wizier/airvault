import type { RunKind, RunningProgress, RunStage } from './api/backups';
import type { Device } from './api/devices';
import { errorText } from './error-text';
import { formatBytes, formatSpeed } from './format';

/** Why the last backup failed, while no run is live; null when it did not. */
export function lastBackupFailure(device: Device, live: RunningProgress | null): string | null {
  const code = device.lastRunErrors?.backup;
  return code && !live ? errorText(code, 'backup_failed') : null;
}

/** Why a device action that needs the phone to itself is disabled, if it is. */
export function blockedReason(device: Device, live: RunningProgress | null): string | null {
  if (device.connection === 'offline') return 'Device is offline';
  return live ? 'Another operation is running on this device' : null;
}

/** An ellipsis marks a phase the progress bar cannot measure. Record, not a
 *  switch: a stage added to RunStage without a label stops compiling. */
const STAGE_LABELS: Record<RunStage, string> = {
  waiting_for_device: 'Waiting for the device to come online…',
  preparing: 'Preparing on the device…',
  activating: 'Activating the device…',
  calculating_changes: 'Calculating changes on the device…',
  backing_up: 'Backing up',
  finalizing: 'Finalizing the backup locally…',
  restoring: 'Restoring',
  cancelling_backup: 'Cancelling…',
  cancelling_restore: 'Cancelling…',
  verifying: 'Checking the stored backups',
  cancelling_verify: 'Cancelling…',
};

/** A server ahead of this client can name a stage it has no label for. */
export function stageUi(stage: RunStage | undefined, kind: RunKind = 'backup'): string {
  return (stage && STAGE_LABELS[stage]) || RUN_COPY[kind].busy;
}

/** The line under a live run's stage: what the device waits for, else what moved so far. */
export function runDetail(run: RunningProgress, noun: string): string {
  if (run.kind !== 'restore' && run.stage === 'waiting_for_device') return `Wake the ${noun} or connect it over USB`;
  if (run.kind !== 'restore' && run.stage === 'preparing') {
    return `Enter the passcode on the ${noun} ${run.auto ? 'within a minute' : 'to continue'}`;
  }
  return [run.transferred > 0 && `${formatBytes(run.transferred)} ${RUN_COPY[run.kind].counted}`, formatSpeed(run.speed)]
    .filter(Boolean)
    .join(' · ');
}

interface RunCopy {
  /** Fallback stage label. */
  busy: string;
  stopHint: string;
  cancelTitle: string;
  stopLabel: string;
  stopEffect: string;
  /** What the byte counter counts. */
  counted: string;
}

export const RUN_COPY: Record<RunKind, RunCopy> = {
  backup: {
    busy: 'Backing up…',
    stopHint: 'Stop this attempt and discard the data received during it',
    cancelTitle: 'Cancel this backup?',
    stopLabel: 'Discard attempt',
    stopEffect:
      'This unfinished attempt and all data received during it will be discarded. Existing completed restore points will not be changed.',
    counted: 'transferred',
  },
  restore: {
    busy: 'Restoring…',
    stopHint: 'Stop this restore; the device then reports it failed and restarts',
    cancelTitle: 'Cancel this restore?',
    stopLabel: 'Stop restore',
    stopEffect:
      'The device stays on “Restore in Progress” until iOS gives up, then reports that the restore failed and restarts. The stored backup is not changed.',
    counted: 'transferred',
  },
  verify: {
    busy: 'Checking the stored backups…',
    stopHint: 'Stop the integrity check',
    cancelTitle: 'Cancel this integrity check?',
    stopLabel: 'Stop check',
    stopEffect: 'The check will stop. What it has already found stays marked.',
    counted: 'checked',
  },
};
