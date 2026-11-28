# Database

## Setup (development)
1. Install PostgreSQL 16.
2. Create user `scpm` and database `scpm`.
3. Set `DATABASE_URL=postgresql://scpm:scpm@localhost:5432/scpm` in `apps/server/.env`.
4. Run `pnpm --filter @scpm/server prisma:migrate`.
5. Run `pnpm --filter @scpm/server prisma:seed`.

## Key Tables
User, Role, Machine, Shift, ProductionRecord, ProductionDefect, DefectCategory, ProductionTask, ProductionTarget, MachineDowntime, AuditLog, SystemSettings, BackupRecord.

## Calculation Rules
- Total Processed = Good + Bad (derived, never stored).
- Defect Rate = Bad / Total × 100.
- Multiple entries per machine/shift/day are additive.
- Daily/weekly/monthly totals are SQL aggregations over ProductionRecord.
- Night shift crossing midnight is attributed to the production date of its start (configured timezone).

## Indexes
All foreign keys and date columns used in filters are indexed (see schema.prisma).
EOF