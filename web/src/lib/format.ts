export function shortUdid(udid: string): string {
  if (!udid) return '';
  if (udid.length <= 15) return udid;
  return `${udid.slice(0, 10)}…${udid.slice(-4)}`;
}

/** Pass the live `$now` store to make the label tick. */
export function relativeTime(iso: string, now: number = Date.now()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return 'at an unknown time';

  const deltaSec = Math.round((now - then) / 1000);
  const past = deltaSec >= 0;
  const s = Math.abs(deltaSec);

  let out: string;
  if (s < 45) return past ? 'just now' : 'in a moment';
  else if (s < 5400) out = `${Math.round(s / 60)}m`;
  else if (s < 129600) out = `${Math.round(s / 3600)}h`;
  else if (s < 1728000) out = `${Math.round(s / 86400)}d`;
  else out = `${Math.round(s / 604800)}w`;

  return past ? `${out} ago` : `in ${out}`;
}

/** Empty without a date. */
export function formatDateTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** From unix seconds (AFC mtimes). */
export function formatDate(unixSec?: number): string {
  if (!unixSec) return '';
  return new Date(unixSec * 1000).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/** Base 1000 matches the sizes iPhone Settings shows. */
export function formatBytes(n?: number, base: 1000 | 1024 = 1024): string {
  if (n === undefined || n < 0) return 'Unknown size';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let v = n;
  let i = 0;
  while (v >= base && i < units.length - 1) {
    v /= base;
    i += 1;
  }
  const digits = v < 10 && i > 0 ? 1 : 0;
  return `${v.toFixed(digits)} ${units[i]}`;
}

/** A disk as Apple sells it, in decimal units: 512 GB, 1 TB. */
export function formatDiskCapacity(n: number): string {
  return n >= 1e12 ? `${Math.round(n / 1e12)} TB` : `${Math.round(n / 1e9)} GB`;
}

export function fileFacts(f: { size?: number; modified?: number }): string {
  return f.modified ? `${formatBytes(f.size)} · ${formatDate(f.modified)}` : formatBytes(f.size);
}

/** Empty for 0/unknown so callers can hide the speed line. */
export function formatSpeed(bytesPerSec?: number): string {
  if (!bytesPerSec || bytesPerSec <= 0) return '';
  return `${formatBytes(bytesPerSec)}/s`;
}

export function formatDuration(startIso?: string, endIso?: string): string {
  if (!startIso || !endIso) return 'an unknown time';
  const a = new Date(startIso).getTime();
  const b = new Date(endIso).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 'an unknown time';
  return formatSeconds(Math.round((b - a) / 1000));
}

export function formatSeconds(secs: number): string {
  const h = Math.floor(secs / 3600);
  secs -= h * 3600;
  const m = Math.floor(secs / 60);
  secs -= m * 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${secs}s`;
  return `${secs}s`;
}

/** Up to two letters for a name without a picture; a number gets "#". A "~" marks a name its owner set. */
export function initials(name: string): string {
  const letters = name
    .replace(/^~/, '')
    .split(/\s+/)
    .filter((word) => /^\p{L}/u.test(word))
    .slice(0, 2)
    .map((word) => word[0].toUpperCase());
  return letters.join('') || '#';
}
