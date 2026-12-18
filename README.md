<div align="center">
  <img src="web/public/airvault-logo.svg" alt="AirVault logo" width="72" />
  <h1>AirVault</h1>
  <p>
    <strong>Self-hosted iPhone and iPad backups over Wi-Fi</strong><br />
    Finder-compatible backups on a schedule, kept as deduplicated restore points.
    One Docker container with a web UI.
  </p>
  <p>
    <a href="https://airvault.cloud"><strong>Website</strong></a> ·
    <a href="#get-started"><strong>Get started</strong></a> ·
    <a href="https://github.com/wizier/airvault/issues"><strong>Issues</strong></a>
  </p>
  <p>
    <a href="https://github.com/wizier/airvault/releases"><img src="https://img.shields.io/github/v/release/wizier/airvault?label=release&color=f45f3a" alt="Latest release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/github/license/wizier/airvault?color=f45f3a" alt="License" /></a>
  </p>
  <br />
  <img src="docs/screenshots/devices.webp" alt="Devices with their last backup and one in progress" />
</div>

<br />

## Features

### Device management

System log, apps, files, power and erase, battery and storage.

<img src="docs/screenshots/device.webp" alt="A device with its tools, storage and battery" />

### Backup browser

Photos, Messages, WhatsApp, Notes, Contacts, calls and Files without a restore;
passwords from encrypted backups.

<img src="docs/screenshots/messages.webp" alt="A Messages conversation read from a backup" />

### Restore points

Incremental and deduplicated by SHA-256. Restore to the device or download as
a Finder backup.

<img src="docs/screenshots/restore-points.webp" alt="Restore points with their size and what each backup transferred" />

## Get started

Requires Docker on a Linux x86-64 host on the same network as the devices.

```bash
curl -O https://raw.githubusercontent.com/wizier/airvault/main/docker-compose.yml
docker compose up -d
```

Open `http://<server>:8080` and sign in with the token from `docker logs airvault`.
Plug the device into the server and press **Pair device**.

> [!WARNING]
> Don't expose AirVault to the internet: it holds full copies of your devices.

## Volumes

| Container path | Holds | Put it on |
|---|---|---|
| `/config` | settings, database, pairing records | app-data storage |
| `/backups` | the backups | a share with room to grow |

Nothing else needs to persist.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `AIRVAULT_PORT` | `8080` | Web UI port |
| `AIRVAULT_AUTH_TOKEN` | *(generated)* | Web UI password; when unset, the stored one is printed in the log |
| `AIRVAULT_LOG_LEVEL` | `info` | `debug` / `info` / `warn` / `error` |
| `AIRVAULT_MUX_LOG_LEVEL` | `warn` | Log level of usbmuxd and netmuxd; `debug` / `trace` for pairing and Wi-Fi issues |
| `TZ` | `Etc/UTC` | Timezone for log timestamps, downloaded backup names and the windows of automatic tasks |
| `PUID` / `PGID` | *(unset — run as root)* | Backups and settings are written as this uid:gid (`99`/`100` on Unraid; `id` shows yours) |
| `UMASK` | *(unset)* | Permission mask for files the container creates |

Paths can be overridden with `AIRVAULT_CONFIG_DIR`, `AIRVAULT_BACKUP_DIR` and
`AIRVAULT_LOCKDOWN_DIR`.

Turning `PUID` on for an install that already ran as root needs a one-time
`chown -R <uid>:<gid>` of the backups folder; new files are owned correctly
from then on.

## Building from source

```bash
make build          # production binary
make test           # Go tests
make lint           # Go and Svelte static analysis
make check          # complete local/CI gate
make dev            # live-reload daemon and UI
make docker-build   # local container image
```

Builds need Go and Node; the complete check also needs `golangci-lint`. The
binary is pure Go (`CGO_ENABLED=0`).

## License

GNU General Public License v3.0 or later — see [LICENSE](LICENSE).
