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

/** How a setting of the backups stands, as its row says it. */
export interface SettingStatus {
  /** In two or three words; null while it is off. */
  value: string | null;
  /** When it runs next, or what being off means. */
  detail: string;
  /** Failed attempts hold it. */
  held?: boolean;
}

function windowText(window: AutoWindow | undefined, timeZone: string): string {
  if (!window) return '';
  const zone = timeZone === browserTimeZone() ? '' : ` (${timeZone})`;
  return `, ${window.start}–${window.end}${zone}`;
}

interface ScheduleCopy {
  off: string;
  /** What a wait until a given moment says, other than the schedule's own. */
  held: Partial<Record<ScheduleWait, string>>;
  due: (window: AutoWindow | undefined) => string;
}

function scheduleStatus<Days extends number>(
  auto: ScheduleState<Days> | undefined,
  every: Record<Days, string>,
  copy: ScheduleCopy,
  now: number,
): SettingStatus {
  if (!auto?.enabled) return { value: null, detail: copy.off };
  const value = every[auto.everyDays];
  if (auto.wait === 'first_backup') return { value, detail: 'Starts after the first backup' };
  // The projection is as old as the last device refetch; a wait that has run
  // out since then is over.
  const at = auto.notBefore;
  if (at && new Date(at).getTime() > now) {
    const when = relativeTime(at, now);
    const held = auto.wait && copy.held[auto.wait];
    return held
      ? { value: 'Paused', detail: `${held}, resumes ${when}`, held: true }
      : { value, detail: `Next ${when}${windowText(auto.window, auto.timeZone)}` };
  }
  return { value, detail: copy.due(auto.window) };
}

export function autoBackupStatus(auto: ScheduleState<AutoBackupDays> | undefined, now: number): SettingStatus {
  return scheduleStatus(
    auto,
    AUTO_BACKUP_EVERY,
    {
      off: 'Backs up only when you start it',
      held: {
        paused: 'Unfinished attempt',
        limit: 'Too many attempts',
      },
      due: (window) => (window ? `Next unlock between ${window.start} and ${window.end}` : 'Starts at the next unlock'),
    },
    now,
  );
}

export function autoVerifyStatus(auto: ScheduleState<AutoVerifyDays> | undefined, now: number): SettingStatus {
  return scheduleStatus(
    auto,
    AUTO_VERIFY_EVERY,
    {
      off: 'Checks only when you press Verify',
      held: { paused: 'Unfinished check' },
      due: (window) => (window ? `Starts between ${window.start} and ${window.end}` : 'Starts shortly'),
    },
    now,
  );
}

export const CLEANUP_THIN: Record<ThinPeriod, { label: string; hint: string; status: string }> = {
  week: { label: 'Keep one a week', hint: 'The last backup of each week stays', status: 'Then one backup a week' },
  month: { label: 'Keep one a month', hint: 'The last backup of each month stays', status: 'Then one backup a month' },
  none: { label: 'Remove them', hint: 'Only the backups of the last days stay', status: 'Older backups are removed' },
};

export function cleanupStatus(cleanup: CleanupSettings | undefined): SettingStatus {
  return cleanup?.enabled
    ? { value: `Keeps ${cleanup.keepDays} days`, detail: CLEANUP_THIN[cleanup.thin].status }
    : { value: null, detail: 'Every backup is kept' };
}
