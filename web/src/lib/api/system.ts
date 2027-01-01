import { request } from './client';
import type { RunningProgress } from './backups';

/** What netmuxd last proved: whether it answers and the devices it sees. */
export interface MuxerStatus {
  up: boolean;
  usb: number;
  wifi: number;
  /** Another service holds the mDNS port, so no Wi-Fi device can be found. */
  wifiBlocked?: boolean;
  error?: string;
}

export interface Status {
  muxer: MuxerStatus;
  running: RunningProgress[];
}

/** The volume the backups are on, in bytes. */
export interface BackupDisk {
  free: number;
  total: number;
}

export function getBackupDisk(signal?: AbortSignal): Promise<BackupDisk> {
  return request<BackupDisk>('/backup-disk', { signal });
}

export function getStatus(signal?: AbortSignal): Promise<Status> {
  return request<Status>('/status', { signal });
}
