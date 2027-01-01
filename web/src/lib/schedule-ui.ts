import type {
  AutoBackupDays,
  AutoVerifyDays,
  AutoWindow,
  CleanupSettings,
  ScheduleState,
  ScheduleWait,
  ThinPeriod,
} from './api/devices';
import { relativeTime } from './format';

/** The IANA zone this browser runs in. */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export const AUTO_BACKUP_EVERY: Record<AutoBackupDays, string> = {
  1: 'Every day',
  3: 'Every 3 days',
  7: 'Every week',
};

export const AUTO_VERIFY_EVERY: Record<AutoVerifyDays, string> = {
  7: 'Every week',
  14: 'Every 2 weeks',
  30: 'Every month',
};

function scheduleText(every: string, window: AutoWindow | undefined, timeZone: string): string {
  if (!window) return every;
  const zone = timeZone === browserTimeZone() ? '' : ` (${timeZone})`;
  return `${every}, ${window.start}–${window.end}${zone}`;
}

interface ScheduleCopy {
  firstBackup: string;
  /** What a wait until a given moment says, other than the schedule's own. */
  held: Partial<Record<ScheduleWait, string>>;
  due: (window: AutoWindow | undefined) => string;
}

/** A task's schedule and when its next run can start (`at` is that moment, if
 *  any); null while the task is off. */
function scheduleStatus<Days extends number>(
  auto: ScheduleState<Days> | undefined,
  every: Record<Days, string>,
  copy: ScheduleCopy,
  now: number,
): { schedule: string; next: string; at?: string } | null {
  if (!auto?.enabled) return null;
  const schedule = scheduleText(every[auto.everyDays], auto.window, auto.timeZone);
  if (auto.wait === 'first_backup') return { schedule, next: copy.firstBackup };
  // The projection is as old as the last device refetch; a wait that has run
  // out since then is over.
  const at = auto.notBefore;
  if (at && new Date(at).getTime() > now) {
    const when = relativeTime(at, now);
    const held = auto.wait && copy.held[auto.wait];
    return { schedule, at, next: held ? `${held} — resumes ${when}` : `Next ${when}` };
  }
  return { schedule, next: copy.due(auto.window) };
}

export function autoBackupStatus(auto: ScheduleState<AutoBackupDays> | undefined, now: number) {
  return scheduleStatus(
    auto,
    AUTO_BACKUP_EVERY,
    {
      firstBackup: 'Starts after the first backup — run it with Back up now',
      held: {
        paused: 'Paused after an unfinished attempt',
        limit: 'Paused after repeated unfinished attempts',
      },
      due: (window) =>
        `Due — starts on the next unlock at home${window ? ` between ${window.start} and ${window.end}` : ''}`,
    },
    now,
  );
}

export function autoVerifyStatus(auto: ScheduleState<AutoVerifyDays> | undefined, now: number) {
  return scheduleStatus(
    auto,
    AUTO_VERIFY_EVERY,
    {
      firstBackup: 'Starts after the first backup',
      held: { paused: 'Paused after an unfinished check' },
      due: (window) => (window ? `Due — starts between ${window.start} and ${window.end}` : 'Due — starts shortly'),
    },
    now,
  );
}

export const CLEANUP_THIN: Record<ThinPeriod, { label: string; hint: string }> = {
  week: { label: 'keep one a week', hint: 'The last backup of each week stays' },
  month: { label: 'keep one a month', hint: 'The last backup of each month stays' },
  none: { label: 'remove them', hint: 'Only the backups of the last days stay' },
};

/** What the cleanup row of the backup card says; null while cleanup is off. */
export function cleanupStatus(cleanup: CleanupSettings | undefined): string | null {
  if (!cleanup?.enabled) return null;
  const last = `Every backup of the last ${cleanup.keepDays} days`;
  switch (cleanup.thin) {
    case 'week':
      return `${last}, then one a week`;
    case 'month':
      return `${last}, then one a month`;
    case 'none':
      return `Only the backups of the last ${cleanup.keepDays} days`;
  }
}
