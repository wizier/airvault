import type { RunKind, RunningProgress, RunStage } from './api/backups';
import type {
  AutoBackupDays,
  AutoVerifyDays,
  AutoWindow,
  BatteryState,
  CleanupSettings,
  Connection,
  Device,
  ScheduleState,
  ScheduleWait,
  ThinPeriod,
} from './api/devices';
import type { IconName } from './components/icons';
import { errorText } from './error-text';
import { relativeTime } from './format';

export type Tone = 'green' | 'amber' | 'red' | 'slate';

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

export function connectionUi(c: Connection): { tone: Tone; label: string; icon: IconName } {
  switch (c) {
    case 'wifi':
      return { tone: 'green', label: 'Wi-Fi', icon: 'wifi' };
    case 'usb':
      return { tone: 'amber', label: 'USB', icon: 'usb' };
    default:
      return { tone: 'slate', label: 'Offline', icon: 'offline' };
  }
}

/** Null when no reading is available, so callers just hide the block. */
export function batteryUi(
  b: BatteryState | null,
): { icon: IconName; cls: string; label: string; title: string } | null {
  if (!b) return null;

  const { level } = b;
  let icon: IconName;
  let cls: string;

  if (b.charging) {
    icon = 'batteryCharging';
    cls = 'text-success';
  } else if (level >= 70) {
    icon = 'batteryFull';
    cls = 'text-base-content/60';
  } else if (level >= 40) {
    icon = 'batteryMedium';
    cls = 'text-base-content/60';
  } else if (level >= 10) {
    icon = 'batteryLow';
    cls = 'text-warning';
  } else {
    icon = 'battery';
    cls = 'text-error';
  }

  return {
    icon,
    cls,
    label: `${level}%`,
    title: b.charging ? `Battery ${level}% · charging` : `Battery ${level}%`,
  };
}

export interface DeviceScreen {
  form: 'phone' | 'tablet';
  /** Screen aspect in portrait (width / height); the frame's proportions. */
  ratio: number;
}

const PHONE: DeviceScreen = { form: 'phone', ratio: 462 / 978 };
// Foldable, drawn closed: the 5.4" cover screen; the inner 1878×2670 is within
// a few percent of it.
const PHONE_FOLD: DeviceScreen = { form: 'phone', ratio: 1398 / 2034 };
// 4:3 — every iPad through the 10.2", plus the whole 12.9"/13" line.
const TABLET_43: DeviceScreen = { form: 'tablet', ratio: 3 / 4 };
// 10.9"/11" edge-to-edge; the Pro's 1668×2388 is within a percent of this.
const TABLET_11: DeviceScreen = { form: 'tablet', ratio: 1640 / 2360 };
const TABLET_MINI: DeviceScreen = { form: 'tablet', ratio: 1488 / 2266 };

// Lockdown ProductType → marketing name, iPhone1,1 … iPhone19,7 (iPhone 18 Pro
// Max outside the US).
const IPHONE_MODELS: Record<string, string> = {
  'iPhone1,1': 'iPhone',
  'iPhone1,2': 'iPhone 3G',
  'iPhone2,1': 'iPhone 3GS',
  'iPhone3,1': 'iPhone 4',
  'iPhone3,2': 'iPhone 4',
  'iPhone3,3': 'iPhone 4',
  'iPhone4,1': 'iPhone 4s',
  'iPhone5,1': 'iPhone 5',
  'iPhone5,2': 'iPhone 5',
  'iPhone5,3': 'iPhone 5c',
  'iPhone5,4': 'iPhone 5c',
  'iPhone6,1': 'iPhone 5s',
  'iPhone6,2': 'iPhone 5s',
  'iPhone7,1': 'iPhone 6 Plus',
  'iPhone7,2': 'iPhone 6',
  'iPhone8,1': 'iPhone 6s',
  'iPhone8,2': 'iPhone 6s Plus',
  'iPhone8,4': 'iPhone SE (2016)',
  'iPhone9,1': 'iPhone 7',
  'iPhone9,2': 'iPhone 7 Plus',
  'iPhone9,3': 'iPhone 7',
  'iPhone9,4': 'iPhone 7 Plus',
  'iPhone10,1': 'iPhone 8',
  'iPhone10,2': 'iPhone 8 Plus',
  'iPhone10,3': 'iPhone X',
  'iPhone10,4': 'iPhone 8',
  'iPhone10,5': 'iPhone 8 Plus',
  'iPhone10,6': 'iPhone X',
  'iPhone11,2': 'iPhone XS',
  'iPhone11,4': 'iPhone XS Max',
  'iPhone11,6': 'iPhone XS Max',
  'iPhone11,8': 'iPhone XR',
  'iPhone12,1': 'iPhone 11',
  'iPhone12,3': 'iPhone 11 Pro',
  'iPhone12,5': 'iPhone 11 Pro Max',
  'iPhone12,8': 'iPhone SE (2020)',
  'iPhone13,1': 'iPhone 12 mini',
  'iPhone13,2': 'iPhone 12',
  'iPhone13,3': 'iPhone 12 Pro',
  'iPhone13,4': 'iPhone 12 Pro Max',
  'iPhone14,2': 'iPhone 13 Pro',
  'iPhone14,3': 'iPhone 13 Pro Max',
  'iPhone14,4': 'iPhone 13 mini',
  'iPhone14,5': 'iPhone 13',
  'iPhone14,6': 'iPhone SE (2022)',
  'iPhone14,7': 'iPhone 14',
  'iPhone14,8': 'iPhone 14 Plus',
  'iPhone15,2': 'iPhone 14 Pro',
  'iPhone15,3': 'iPhone 14 Pro Max',
  'iPhone15,4': 'iPhone 15',
  'iPhone15,5': 'iPhone 15 Plus',
  'iPhone16,1': 'iPhone 15 Pro',
  'iPhone16,2': 'iPhone 15 Pro Max',
  'iPhone17,1': 'iPhone 16 Pro',
  'iPhone17,2': 'iPhone 16 Pro Max',
  'iPhone17,3': 'iPhone 16',
  'iPhone17,4': 'iPhone 16 Plus',
  'iPhone17,5': 'iPhone 16e',
  'iPhone18,1': 'iPhone 17 Pro',
  'iPhone18,2': 'iPhone 17 Pro Max',
  'iPhone18,3': 'iPhone 17',
  'iPhone18,4': 'iPhone Air',
  'iPhone18,5': 'iPhone 17e',
  'iPhone19,2': 'iPhone 18 Pro',
  'iPhone19,3': 'iPhone 18 Pro Max',
  'iPhone19,7': 'iPhone 18 Pro Max',
};

const IPHONE_FOLD_MODELS: Record<string, string> = {
  'iPhone19,4': 'iPhone Duo',
};

// iPads, split by the body the preview draws. Wi-Fi, cellular and China
// variants of one model share a name because they share that body.
const IPAD_43_MODELS: Record<string, string> = {
  'iPad1,1': 'iPad',
  'iPad1,2': 'iPad',
  'iPad2,1': 'iPad 2',
  'iPad2,2': 'iPad 2',
  'iPad2,3': 'iPad 2',
  'iPad2,4': 'iPad 2',
  'iPad2,5': 'iPad mini',
  'iPad2,6': 'iPad mini',
  'iPad2,7': 'iPad mini',
  'iPad3,1': 'iPad (3rd gen)',
  'iPad3,2': 'iPad (3rd gen)',
  'iPad3,3': 'iPad (3rd gen)',
  'iPad3,4': 'iPad (4th gen)',
  'iPad3,5': 'iPad (4th gen)',
  'iPad3,6': 'iPad (4th gen)',
  'iPad4,1': 'iPad Air',
  'iPad4,2': 'iPad Air',
  'iPad4,3': 'iPad Air',
  'iPad4,4': 'iPad mini 2',
  'iPad4,5': 'iPad mini 2',
  'iPad4,6': 'iPad mini 2',
  'iPad4,7': 'iPad mini 3',
  'iPad4,8': 'iPad mini 3',
  'iPad4,9': 'iPad mini 3',
  'iPad5,1': 'iPad mini 4',
  'iPad5,2': 'iPad mini 4',
  'iPad5,3': 'iPad Air 2',
  'iPad5,4': 'iPad Air 2',
  'iPad6,3': 'iPad Pro 9.7″',
  'iPad6,4': 'iPad Pro 9.7″',
  'iPad6,7': 'iPad Pro 12.9″',
  'iPad6,8': 'iPad Pro 12.9″',
  'iPad6,11': 'iPad (5th gen)',
  'iPad6,12': 'iPad (5th gen)',
  'iPad7,1': 'iPad Pro 12.9″ (2nd gen)',
  'iPad7,2': 'iPad Pro 12.9″ (2nd gen)',
  'iPad7,3': 'iPad Pro 10.5″',
  'iPad7,4': 'iPad Pro 10.5″',
  'iPad7,5': 'iPad (6th gen)',
  'iPad7,6': 'iPad (6th gen)',
  'iPad7,11': 'iPad (7th gen)',
  'iPad7,12': 'iPad (7th gen)',
  'iPad8,5': 'iPad Pro 12.9″ (3rd gen)',
  'iPad8,6': 'iPad Pro 12.9″ (3rd gen)',
  'iPad8,7': 'iPad Pro 12.9″ (3rd gen)',
  'iPad8,8': 'iPad Pro 12.9″ (3rd gen)',
  'iPad8,11': 'iPad Pro 12.9″ (4th gen)',
  'iPad8,12': 'iPad Pro 12.9″ (4th gen)',
  'iPad11,1': 'iPad mini (5th gen)',
  'iPad11,2': 'iPad mini (5th gen)',
  'iPad11,3': 'iPad Air (3rd gen)',
  'iPad11,4': 'iPad Air (3rd gen)',
  'iPad11,6': 'iPad (8th gen)',
  'iPad11,7': 'iPad (8th gen)',
  'iPad12,1': 'iPad (9th gen)',
  'iPad12,2': 'iPad (9th gen)',
  'iPad13,8': 'iPad Pro 12.9″ (5th gen)',
  'iPad13,9': 'iPad Pro 12.9″ (5th gen)',
  'iPad13,10': 'iPad Pro 12.9″ (5th gen)',
  'iPad13,11': 'iPad Pro 12.9″ (5th gen)',
  'iPad14,5': 'iPad Pro 12.9″ (6th gen)',
  'iPad14,6': 'iPad Pro 12.9″ (6th gen)',
  'iPad14,10': 'iPad Air 13″ (M2)',
  'iPad14,11': 'iPad Air 13″ (M2)',
  'iPad15,5': 'iPad Air 13″ (M3)',
  'iPad15,6': 'iPad Air 13″ (M3)',
  'iPad16,5': 'iPad Pro 13″ (M4)',
  'iPad16,6': 'iPad Pro 13″ (M4)',
  'iPad16,10': 'iPad Air 13″ (M4)',
  'iPad16,11': 'iPad Air 13″ (M4)',
  'iPad17,3': 'iPad Pro 13″ (M5)',
  'iPad17,4': 'iPad Pro 13″ (M5)',
};

const IPAD_11_MODELS: Record<string, string> = {
  'iPad8,1': 'iPad Pro 11″',
  'iPad8,2': 'iPad Pro 11″',
  'iPad8,3': 'iPad Pro 11″',
  'iPad8,4': 'iPad Pro 11″',
  'iPad8,9': 'iPad Pro 11″ (2nd gen)',
  'iPad8,10': 'iPad Pro 11″ (2nd gen)',
  'iPad13,1': 'iPad Air (4th gen)',
  'iPad13,2': 'iPad Air (4th gen)',
  'iPad13,4': 'iPad Pro 11″ (3rd gen)',
  'iPad13,5': 'iPad Pro 11″ (3rd gen)',
  'iPad13,6': 'iPad Pro 11″ (3rd gen)',
  'iPad13,7': 'iPad Pro 11″ (3rd gen)',
  'iPad13,16': 'iPad Air (5th gen)',
  'iPad13,17': 'iPad Air (5th gen)',
  'iPad13,18': 'iPad (10th gen)',
  'iPad13,19': 'iPad (10th gen)',
  'iPad14,3': 'iPad Pro 11″ (4th gen)',
  'iPad14,4': 'iPad Pro 11″ (4th gen)',
  'iPad14,8': 'iPad Air 11″ (M2)',
  'iPad14,9': 'iPad Air 11″ (M2)',
  'iPad15,3': 'iPad Air 11″ (M3)',
  'iPad15,4': 'iPad Air 11″ (M3)',
  'iPad15,7': 'iPad (A16)',
  'iPad15,8': 'iPad (A16)',
  'iPad16,3': 'iPad Pro 11″ (M4)',
  'iPad16,4': 'iPad Pro 11″ (M4)',
  'iPad16,8': 'iPad Air 11″ (M4)',
  'iPad16,9': 'iPad Air 11″ (M4)',
  'iPad17,1': 'iPad Pro 11″ (M5)',
  'iPad17,2': 'iPad Pro 11″ (M5)',
};

const IPAD_MINI_MODELS: Record<string, string> = {
  'iPad14,1': 'iPad mini (6th gen)',
  'iPad14,2': 'iPad mini (6th gen)',
  'iPad16,1': 'iPad mini (A17 Pro)',
  'iPad16,2': 'iPad mini (A17 Pro)',
};

const MODELS = new Map<string, { name: string; screen: DeviceScreen }>(
  (
    [
      [PHONE, IPHONE_MODELS],
      [PHONE_FOLD, IPHONE_FOLD_MODELS],
      [TABLET_43, IPAD_43_MODELS],
      [TABLET_11, IPAD_11_MODELS],
      [TABLET_MINI, IPAD_MINI_MODELS],
    ] as const
  ).flatMap(([screen, models]) =>
    Object.entries(models).map(([productType, name]) => [productType, { name, screen }] as const),
  ),
);

/** Unknown or non-Apple identifiers pass through unchanged. */
export function modelDisplayName(productType?: string): string | undefined {
  return productType ? (MODELS.get(productType)?.name ?? productType) : undefined;
}

/** Body the preview draws; a model newer than this build falls back by family. */
export function deviceScreen(productType?: string): DeviceScreen {
  const known = productType ? MODELS.get(productType) : undefined;
  if (known) return known.screen;
  return isTablet(productType) ? TABLET_11 : PHONE;
}

export function deviceIcon(productType?: string): IconName {
  return isTablet(productType) ? 'tablet' : 'phone';
}

export function deviceNoun(productType?: string): string {
  return isTablet(productType) ? 'iPad' : 'iPhone';
}

/** Mirrors the server rule: a backup from a strictly newer iOS is refused. */
export function newerIOS(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  const av = a.split('.').map(Number);
  const bv = b.split('.').map(Number);
  for (let i = 0; i < Math.max(av.length, bv.length); i++) {
    const x = av[i] || 0;
    const y = bv[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}

/** iPadOS only split from iOS in 13 — older iPads still report plain iOS. */
export function osName(productType?: string, version?: string): string {
  return isTablet(productType) && Number.parseInt(version ?? '', 10) >= 13 ? 'iPadOS' : 'iOS';
}

function isTablet(productType?: string): boolean {
  return productType?.startsWith('iPad') ?? false;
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

interface RunCopy {
  /** Fallback stage label. */
  busy: string;
  running: string;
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
    running: 'A backup is running right now',
    stopHint: 'Stop this attempt and discard the data received during it',
    cancelTitle: 'Cancel this backup?',
    stopLabel: 'Discard attempt',
    stopEffect:
      'This unfinished attempt and all data received during it will be discarded. Existing completed restore points will not be changed.',
    counted: 'transferred',
  },
  restore: {
    busy: 'Restoring…',
    running: 'A restore is running right now',
    stopHint: 'Stop this restore; the device then reports it failed and restarts',
    cancelTitle: 'Cancel this restore?',
    stopLabel: 'Stop restore',
    stopEffect:
      'The device stays on “Restore in Progress” until iOS gives up, then reports that the restore failed and restarts. The stored backup is not changed.',
    counted: 'transferred',
  },
  verify: {
    busy: 'Checking the stored backups…',
    running: 'An integrity check is running right now',
    stopHint: 'Stop the integrity check',
    cancelTitle: 'Cancel this integrity check?',
    stopLabel: 'Stop check',
    stopEffect: 'The check will stop. What it has already found stays marked.',
    counted: 'checked',
  },
};
