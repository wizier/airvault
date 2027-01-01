import type { BatteryState, Connection } from './api/devices';
import type { IconName } from './components/icons';
import { IPAD_11_MODELS, IPAD_43_MODELS, IPAD_MINI_MODELS } from './ipad-models';
import { IPHONE_FOLD_MODELS, IPHONE_MODELS } from './iphone-models';

export type Tone = 'green' | 'amber' | 'red' | 'slate';

export function connectionUi(c: Connection): { label: string; icon: IconName } {
  switch (c) {
    case 'wifi':
      return { label: 'Wi-Fi', icon: 'wifi' };
    case 'usb':
      return { label: 'USB', icon: 'usb' };
    default:
      return { label: 'Offline', icon: 'offline' };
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
    cls = 'text-base-content/60';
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
