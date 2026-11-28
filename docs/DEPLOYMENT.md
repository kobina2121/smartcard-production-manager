# Deployment

## Single-Computer
1. Install PostgreSQL 16.
2. Create database and user.
3. Copy `apps/server/.env.example` to `.env` and fill values.
4. Run migrations and seed.
5. Start backend: `pnpm --filter @scpm/server start`.
6. Launch desktop executable (or `pnpm --filter @scpm/desktop dev` in dev).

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
Build with `pnpm --filter @scpm/desktop build` then electron-builder (NSIS). Output in `apps/desktop/release`.
EOF