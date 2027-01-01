import type { HardwareInfo } from './api/devices';

export interface HardwareRow {
  label: string;
  value: string;
  mono?: boolean;
  /** Masked until revealed. */
  secret?: boolean;
  cls?: string;
}

const celsius = (centi: number) => `${(centi / 100).toFixed(1)} °C`;
const volts = (mv: number) => `${(mv / 1000).toFixed(2)} V`;
const amps = (ma: number) => `${(ma / 1000).toFixed(2)} A`;

type Value = string | false | 0 | undefined;

const row = (label: string, value: Value, more: Partial<HardwareRow> = {}): HardwareRow | null =>
  value ? { label, value, ...more } : null;

/** Keeps the rows the device gave a value for. */
const present = (rows: (HardwareRow | null)[]): HardwareRow[] => rows.filter((r) => r !== null);

export function batteryRows(hw: HardwareInfo): HardwareRow[] {
  const health = hw.batteryHealthPct;
  // Charge/discharge power in watts (P = V·I) — more meaningful than raw mA.
  // Positive = charging into the cell, negative = discharging.
  const watts = ((hw.batteryVoltageMv ?? 0) / 1000) * ((hw.batteryAmperageMa ?? 0) / 1000);
  return present([
    row('Health', health && `${health}%`, { cls: health && health <= 79 ? 'text-warning' : '' }),
    row('Cycles', hw.batteryCycles && `${hw.batteryCycles}`),
    row('Capacity', hw.batteryMaxCapacity && `${hw.batteryMaxCapacity} mAh`),
    row('Temp', hw.batteryTemperature && celsius(hw.batteryTemperature)),
    row('Voltage', hw.batteryVoltageMv && volts(hw.batteryVoltageMv)),
    row(
      watts > 0 ? 'Charging' : 'Draw',
      Math.abs(watts) >= 0.05 && `${watts > 0 ? '+' : '−'}${Math.abs(watts).toFixed(1)} W`,
    ),
    row('Charger', hw.chargerWatts && `${hw.chargerWatts} W${hw.chargerWireless ? ' wireless' : ''}`),
    row('Serial', hw.batterySerial, { mono: true, secret: true }),
  ]);
}

export function lifetimeRows(hw: HardwareInfo): HardwareRow[] {
  const hours = hw.batteryOperatingHours;
  return present([
    row('Max temp', hw.batteryLifetimeMaxTemp && celsius(hw.batteryLifetimeMaxTemp)),
    row('Min temp', hw.batteryLifetimeMinTemp && celsius(hw.batteryLifetimeMinTemp)),
    row('Avg temp', hw.batteryLifetimeAvgTemp && celsius(hw.batteryLifetimeAvgTemp)),
    row('Peak charge', hw.batteryMaxChargeCurrentMa && amps(hw.batteryMaxChargeCurrentMa)),
    row('Peak draw', hw.batteryMaxDischargeCurrentMa && amps(hw.batteryMaxDischargeCurrentMa)),
    row('Max voltage', hw.batteryMaxPackVoltageMv && volts(hw.batteryMaxPackVoltageMv)),
    row('Min voltage', hw.batteryMinPackVoltageMv && volts(hw.batteryMinPackVoltageMv)),
    row('Operating time', hours && (hours < 48 ? `${hours} h` : `${Math.round(hours / 24)} d`)),
  ]);
}

export function identityRows(hw: HardwareInfo): HardwareRow[] {
  const mono = { mono: true };
  const secret = { mono: true, secret: true };
  const sims = hw.sims ?? [];
  return present([
    row('Model ID', hw.productType, mono),
    row('Model', hw.modelNumber, mono),
    row('Board', hw.hardwareModel, mono),
    row('Region', hw.region, mono),
    row('OS build', hw.buildVersion, mono),
    row('Serial', hw.serial, secret),
    row('Phone number', hw.phoneNumber, secret),
    row('Time zone', hw.timeZone),
    row('Wi-Fi MAC', hw.wifiMac, secret),
    row('Bluetooth MAC', hw.bluetoothMac, secret),
    ...sims.flatMap((sim, i) => {
      const which = sims.length > 1 ? `SIM ${i + 1}${sim.slot ? ` (${sim.slot})` : ''} ` : '';
      return [row(`${which}Carrier`, sim.carrier), row(`${which}IMEI`, sim.imei, secret)];
    }),
  ]);
}
