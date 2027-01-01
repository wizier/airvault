import { listApps } from './api/apps';
import { deleteDeviceBackups, deleteSnapshots, listRestorePoints, type RestorePoint } from './api/backups';
import {
  eraseDevice,
  getDeviceBattery,
  getHardwareInfo,
  getStorageUsage,
  listDevices,
  unpairDevice,
  type Device,
} from './api/devices';
import { getPairState } from './api/pairing';
import { getBackupDisk, getStatus } from './api/system';
import { KeyedResources, Resource } from './resource.svelte';

export const statusStore = new Resource(getStatus);
export const backupDiskStore = new Resource(getBackupDisk);
export const devicesStore = new Resource(listDevices);
export const restorePointsStore = new Resource(listRestorePoints);
export const deviceAppsResources = new KeyedResources(listApps);
// A live hardware snapshot per device; read on demand (Refresh re-reads). Keyed
// by udid so switching devices swaps to a fresh Resource, never stale identity.
export const hardwareResources = new KeyedResources(getHardwareInfo);
// Loaded apart from the snapshot: the phone counts it for seconds.
export const storageResources = new KeyedResources(getStorageUsage);
// Charge status is client-owned live telemetry, kept per-udid outside the
// wholesale-replaced device list so a list refresh never clobbers a fresh poll.
export const batteryResources = new KeyedResources(getDeviceBattery);
// Pairing-wizard device state: pair.changed / pair.trust / muxer.changed SSE
// events drive refreshes — each pair-state read costs real lockdown traffic.
export const pairStateStore = new Resource(getPairState);

/** A device's restore points, the latest first; empty until the list loads. */
export function restorePointsOf(udid: string): RestorePoint[] {
  return (restorePointsStore.data ?? []).filter((point) => point.udid === udid);
}

// Mutations below apply their confirmed result to every affected list at once;
// the SSE events that follow confirm it idempotently.

export function patchDevice(udid: string, patch: (device: Device) => Device): void {
  devicesStore.mutate((devices) => devices.map((d) => (d.udid === udid ? patch(d) : d)));
}

export function dropDevice(udid: string): void {
  devicesStore.mutate((devices) => devices.filter((d) => d.udid !== udid));
}

export async function unpair(udid: string, deleteBackups: boolean): Promise<void> {
  await unpairDevice(udid, { deleteBackups });
  dropDevice(udid);
}

/** The erased phone no longer knows this host, so like an unpaired one it
 *  leaves the list; its backups stay. */
export async function erase(udid: string): Promise<void> {
  await eraseDevice(udid);
  dropDevice(udid);
}

/** An orphaned device exists only through its backups, so it leaves the list. */
export async function deleteAllBackups(device: Device): Promise<void> {
  const udid = device.udid;
  await deleteDeviceBackups(udid);
  restorePointsStore.mutate((points) => points.filter((p) => p.udid !== udid));
  if (device.orphaned) {
    dropDevice(udid);
    return;
  }
  patchDevice(udid, (d) => ({
    ...d,
    diskBytes: undefined,
    restorePoints: undefined,
    damagedPoints: undefined,
    lastBackup: undefined,
    lastRunErrors: undefined,
  }));
}

/** Disk space frees in the background; a later backup.catalog event refreshes sizes. */
export async function deleteRestorePoints(udid: string, snapshotIds: string[]): Promise<void> {
  await deleteSnapshots(udid, snapshotIds);
  const deleted = new Set(snapshotIds);
  restorePointsStore.mutate((points) => points.filter((p) => !deleted.has(p.snapshotId)));
}
