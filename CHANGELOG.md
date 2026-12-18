# Changelog

## v0.7.2 - 2026-12-08

### Improved

- **Storage as iPhone Settings shows it.** The device page draws a storage bar with apps and photos counted apart; battery and identity fold under it
- Battery health, cycle count, charger and the battery's lifetime log on iOS 27
- The backup history shows each restore point's iOS version
- Esc leaves an inner view of the backup browser
- The "can't reach AirVault" banner appears as soon as the event stream drops
- Current Go and web dependencies, daisyUI 5.8

### Fixed

- A backup fails before the transfer, not midway, when the device withholds its details
- Backups whose device is gone no longer offer device actions
- The erase confirmation accepts either apostrophe in the device name
- Chat search covers every chat; a note's attachment is found by its folder; an empty file opens empty

## v0.7.0 - 2026-11-10

### New Features

- **Automatic tasks in one window:** backup, cleanup and scheduled integrity checks; "Verified" expires when the last check gets old
- Damaged backups are flagged on the device tile

### Improved

- A full backup runs when the device's backup encryption is turned on or off
- iPhone or iPad named by its device type everywhere
- Every error has its own message
- Files is always listed in a backup's contents

### Fixed

- An integrity check sets aside what it cannot read; a file that fails to open is no longer marked damaged
- A refused restart or shutdown shows its own error
- A USB device without a product type keeps its name

## v0.6.5 - 2026-10-08

### New Features

- **Files and passwords in the backup browser:** Files app documents with media preview, saved Wi-Fi, app and website passwords grouped by app, with app icons

### Improved

- The browser doesn't cache backup contents

## v0.6.0 - 2026-10-05

### New Features

- **Automatic cleanup:** after each backup, old ones are thinned out to one a week or a month
- An unlocked encrypted backup stays open for browsing without the password, up to five at a time, and is marked on its browse button

## v0.5.0 - 2026-10-04

### New Features

- **Backup browser:** photos by month and album, Messages, WhatsApp, Notes, contacts and call history from any restore point
- Message search across chats and within a chat, with jumps between matches

### Improved

- Contact photos in chats; call history names the calling app
- SMS senders are named apart

### Fixed

- A file that failed its integrity check keeps showing as damaged

## v0.4.0 - 2026-09-30

### New Features

- **Automatic backups**
- **Download a restore point** as a Finder-compatible `.tar`; interrupted downloads resume
- **Integrity check:** Verify re-hashes stored files, and damaged restore points are marked instead of deleted
- Erase a device
- Newer iPhone and iPad models

### Improved

- **Device engine rewritten in pure Go**, replacing the Rust one: usbmuxd, lockdown, pairing, AFC and MobileBackup2
- Restore points are paged
- Container health check and graceful stop
- Pausing the console stops its stream
- Go 1.27 and current dependencies

## v0.3.0 - 2026-09-26

### Improved

- The lock-screen wallpaper shows until the device is unlocked
- App icons load in one batch; app installs report progress
- Faster file access over pooled AFC connections
- Downloads go through the browser's own downloader and can resume

### Fixed

- Stale views and event stream recovery in the web UI
- An empty answer when an AFC session closed
- Refresh of the device and restore point lists

## v0.2.0 - 2026-08-08

### New Features

- **iPad support:** model names and a device frame per model

### Improved

- Backup progress measures the data received, with its own stage while the device prepares changes
- Debian trixie base image with the netmuxd release
- Go 1.26.5 and updated dependencies

## v0.1.0 - 2026-07-30

### New Features

- First release
- `PUID`, `PGID` and `UMASK` variables
- Image attestation instead of a pushed certificate: verify with `gh attestation verify`
