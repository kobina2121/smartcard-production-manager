# Deployment

## Single-Computer Offline Windows Install
The NSIS installer includes the Electron app, API server, and the official PostgreSQL 16 Windows installer. Setup installs PostgreSQL as a local service and creates the database on the desktop computer. No internet connection is used at runtime.

1. On a build machine with the project dependencies installed, place the pinned EDB PostgreSQL 16.16.1 x64 installer at `apps/desktop/vendor/postgresql-16-windows-x64.exe`.
2. Run `pnpm package:win`. The build validates the PostgreSQL payload checksum and writes the offline installer to `apps/desktop/release`.
3. Copy the generated NSIS `.exe` to the offline desktop and run it as an administrator.
4. Start SmartCard Production Manager from the Start menu. It starts its local API and applies pending migrations automatically.

PostgreSQL stores its database under `%PROGRAMDATA%\ICPS\SmartCard Production Manager\PostgreSQLData`. Electron settings, login state, and the default backup folder live under the signed-in user's local AppData directory. Upgrades and app uninstall preserve PostgreSQL and production data.

The first administrator is `admin@smartcard.local` with password `Admin@12345`; change it after the first sign-in. The installer initializes roles, shifts, defect categories, and settings. It does not create sample machines or production records.

For development, run `pnpm dev`; it starts the desktop app and the local API. The computer needs its local PostgreSQL service running.

## Multi-Computer (LAN)
1. Designate one machine as server. Install PostgreSQL + backend there. Set `HOST=0.0.0.0`.
2. Configure firewall to allow port 4000.
3. On each workstation, set environment variable `SCPM_SERVER_URL=http://<server-ip>:4000` before launching the desktop app, or configure in Settings.
4. All workstations share the central database.

## Backup
- Manual: Settings → Create Backup Now (uses pg_dump).
- Automatic: configure path + interval in Settings.
- Restore: `psql ... -f <backup.sql>` or use `/api/backup/restore`.

## Installer
Use `pnpm package:win` to make a self-contained offline Windows NSIS installer. The EDB PostgreSQL payload is required at build time and is embedded in the resulting installer; the offline computer does not need to download it.
EOF
