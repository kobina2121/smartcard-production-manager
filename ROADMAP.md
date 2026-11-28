# SmartCard Production Manager — Architecture & Implementation Roadmap

## 1. System Analysis

### 1.1 Purpose
SmartCard Production Manager is an **offline-first, desktop production tracking system** for the **Milling and Embedding Department** of a smart card manufacturing company. It replaces handwritten production logs, manual calculations, and fragmented spreadsheets with a single authoritative record of machine output across **Morning / Afternoon / Night** shifts.

### 1.2 Core Business Objects
| Object | Description |
|---|---|
| User | Authenticated account with a Role |
| Role | Administrator / Supervisor / Operator |
| Machine | Physical milling/embedding machine with code, name, status, targets |
| Shift | One of 3 configurable shifts (Morning/Afternoon/Night), with start/end times, may cross midnight |
| ProductionRecord | One submission: machine + shift + productionDate + good + bad + notes, by an operator |
| ProductionDefect | Classified bad cards by defect category, reconciled to a ProductionRecord |
| ProductionTask | Assigned daily task to a machine/operator with target |
| ProductionTarget | Expected output for machine × shift × date |
| MachineDowntime | Downtime interval with reason, separate from production |
| DefectCategory | Configurable defect types (Chip, Card, Milling, Embedding, Other, custom) |
| AuditLog | Every mutation with before/after, user, reason, timestamp |
| SystemSettings | Company name, dept, timezone, shift times, backup config |
| BackupRecord | Backup history |

### 1.3 Critical Business Rules (must be enforced server-side)
1. **Total Processed = Good + Bad** (never stored as input; always derived).
2. **Defect Rate = Bad / Total × 100** (derived).
3. **Multiple entries per machine/shift/day are additive** — new submissions never overwrite; each is an independent row.
4. **Daily/weekly/monthly totals are server-side aggregations** over `ProductionRecord`, never maintained as separate totals.
5. **Night shift crossing midnight belongs to the production date of its start**, computed using configured company timezone, not the client clock.
6. **Defect reconciliation**: sum of classified defect quantities must equal the record's bad quantity (when classification is required).
7. **No negative quantities**; quantities are non-negative integers.
8. **Targets differ per machine and per shift**.
9. **Historical records preserved** when machines/operators deactivated (soft delete only).
10. **Sensitive corrections require supervisor authorization + audit log + reason**.
11. **Role permissions enforced on backend**, not just UI hiding.

### 1.4 Identified Ambiguities / Questions for Stakeholders
1. **Timezone**: Which timezone is the company in? (Affects night-shift date attribution and "today".) → Configurable in Settings, default to local machine TZ of server.
2. **Shift auto-detection**: Should the app auto-select the current shift from clock, or always require manual selection? → Recommend: auto-suggest, allow override, but record the selected shift explicitly.
3. **Edit window**: Can operators edit their own entries within the same shift/day, or only supervisors? → Recommend: operators can edit own entries within same calendar day; supervisors any; admins any; all edits audited.
4. **Defect reconciliation strictness**: Is classification mandatory for every bad card, or optional? → Recommend: optional by default, configurable; when provided, must reconcile exactly.
5. **Downtime vs production**: Does downtime pause production counting? → Downtime is informational only; production figures are independent.
6. **Machine "currently producing"**: Derived from an open production entry in current shift with no downtime? → Recommend: status field manually set + auto-hint.
7. **Multi-computer without LAN**: If computers cannot reach each other, they operate in **Standalone Mode** with isolated DB; reconciliation must be manual. Document this explicitly; do not fake sync.
8. **Backup target**: Where should backups be stored (local disk / network share / both)? → Recommend: configurable path, warn if same physical disk as DB.
9. **User provisioning**: Self-registration or admin-created accounts? → Admin-created only; no public signup.
10. **Password policy / MFA**: Local password with bcrypt; optional MFA out of scope for v1 unless requested.
11. **Concurrent submissions**: Use DB transactions + unique constraints + optimistic locking; idempotency keys for retry safety.

---

## 2. Recommended Architecture

### 2.1 Deployment Modes

**Mode A — Single-Computer (testing / small site)**
- Electron app + embedded Fastify backend + PostgreSQL on same machine.
- Simplest; good for development and piloting.

**Mode B — Multi-Computer via LAN (recommended for production)**
- One designated machine (or small server) runs **PostgreSQL + Fastify backend**.
- Each operator workstation runs the **Electron client only**, connecting to the backend over LAN (HTTP on a configured host:port).
- All clients share one central DB. No data divergence.
- Requires: static IP or hostname for server, firewall rule for backend port, DB credentials stored only on server.

**Mode C — Standalone (no LAN)**
- Each machine has its own DB. Data does NOT sync. System must clearly label itself "Standalone Mode" and warn that records are local only. Reconciliation is manual. Not recommended for multi-site.

### 2.2 Process Topology
```
┌──────────────────────────────┐        LAN (HTTP/JSON)        ┌──────────────────────────────┐
│  Workstation (Electron)      │  ──────────────────────────►  │  Server machine              │
│  - React renderer            │                               │  - Fastify backend (Node)    │
│  - Preload (IPC)             │  ◄──────────────────────────  │  - Prisma ORM                │
│  - NO DB credentials         │                               │  - PostgreSQL                │
└──────────────────────────────┘                               └──────────────────────────────┘
```

### 2.3 Security
- Context isolation ON, nodeIntegration OFF, sandbox ON.
- Preload exposes a typed, allowlisted IPC bridge only.
- Backend validates every request (Zod) + role middleware.
- Passwords hashed with bcrypt (cost 12).
- JWT (short-lived access + refresh) stored in httpOnly-style secure storage; or session cookies. For desktop, use encrypted token in OS keychain via `keytar` (optional). v1: encrypted local file with machine-bound key.
- CSP: `default-src 'self'; connect-src 'self' http://<server>;` (configured per deployment).
- No DB credentials in renderer or packaged client.
- Backend binds to LAN interface only when in server mode; client mode has no backend.

### 2.4 Offline Behavior
- Client detects backend reachability (health ping every 15s).
- Status indicator: Connected / Reconnecting / Offline (Standalone).
- When offline, mutation actions are disabled with clear messaging; read-only cached views may be shown from last successful fetch (in-memory, not a second DB).
- No silent queuing of mutations in v1 (avoids conflict complexity); v2 may add outbox. Documented as future work.

---

## 3. Technology Stack (pinned, stable)

| Layer | Tech | Notes |
|---|---|---|
| Desktop shell | Electron 32+ | Builder for Windows installer |
| Frontend | React 18 + TS 5 + Vite 5 | |
| Styling | Tailwind CSS 3 + shadcn/ui | Radix primitives |
| Icons | Lucide React | |
| Forms | React Hook Form + Zod | |
| Charts | Recharts | |
| Backend | Node 20 LTS + Fastify 4 | |
| ORM | Prisma 5 | |
| DB | PostgreSQL 15/16 | |
| Validation | Zod (shared package) | |
| Reports | ExcelJS, pdfkit (or puppeteer offline) | pdfkit preferred (no browser dep) |
| Packaging | electron-builder (NSIS) | |
| Tests | Vitest + Playwright (E2E optional) | |
| Monorepo | pnpm workspaces | `apps/desktop`, `apps/server`, `packages/shared` |

---

## 4. Database Schema (Prisma) — Design

### 4.1 Entities & Key Fields

**User**
- id (uuid), email (unique), passwordHash, fullName, roleId (FK Role), isActive, createdAt, updatedAt, lastLoginAt

**Role**
- id, code (ADMIN/SUPERVISOR/OPERATOR), name, permissions (jsonb array of permission strings)

**Machine**
- id, code (unique), name, description, status (ACTIVE/INACTIVE/MAINTENANCE), assignedOperatorId (FK User, nullable), createdAt, updatedAt, deactivatedAt

**Shift**
- id, code (MORNING/AFTERNOON/NIGHT), name, startTime (HH:mm), endTime (HH:mm), crossesMidnight (bool), isActive, sortOrder

**ProductionRecord**
- id (uuid), machineId, shiftId, productionDate (date), goodQty (int >=0), badQty (int >=0), notes, operatorId, createdAt, updatedAt, createdById, updatedById, isDeleted (soft), correctionReason
- Indexes: (machineId, productionDate), (shiftId, productionDate), (operatorId), (createdAt)

**ProductionDefect**
- id, productionRecordId, defectCategoryId, quantity (int >=0), notes
- Unique: (productionRecordId, defectCategoryId)

**DefectCategory**
- id, code, name, isActive, sortOrder, createdAt, updatedAt

**ProductionTask**
- id, machineId, title, description, assignedOperatorId, productionDate, shiftId, targetQty, priority (LOW/MEDIUM/HIGH/CRITICAL), deadline (datetime), status (PENDING/IN_PROGRESS/COMPLETED/ON_HOLD), createdAt, updatedAt, completedAt

**ProductionTarget**
- id, machineId, shiftId (nullable = daily aggregate), productionDate (date, nullable = recurring), targetQty, effectiveFrom, effectiveTo, createdBy
- Unique constraints to avoid overlaps (validated in service)

**MachineDowntime**
- id, machineId, productionDate, shiftId, startTime (datetime), endTime (datetime), durationMinutes (derived), reason, operatorId, notes, createdAt

**AuditLog**
- id, entityType, entityId, action (CREATE/UPDATE/DELETE/CORRECTION), userId, before (jsonb), after (jsonb), reason, ipAddress, createdAt

**SystemSettings**
- id (singleton), companyName, departmentName, timezone, currency, backupPath, autoBackupEnabled, autoBackupIntervalHours, lastBackupAt, ...

**BackupRecord**
- id, filePath, sizeBytes, status (SUCCESS/FAILED), startedAt, completedAt, triggeredBy, errorMessage

### 4.2 Aggregation Strategy
All reports use SQL `GROUP BY` + `SUM` over `ProductionRecord` filtered by date range, machine, shift. No cached totals. Prisma `$queryRaw` or aggregate queries. Indexes support range scans.

### 4.3 Night Shift Date Attribution
- `productionDate` is explicitly stored on each record (chosen by user, auto-suggested by server based on shift + current server time in configured TZ).
- Server computes suggestion: if now falls within a shift that crosses midnight, attribute to the shift's start date.
- All aggregations group by `productionDate`, not `createdAt`.

---

## 5. Implementation Roadmap (Phased)

### Phase 0 — Project Scaffolding (Foundation prep)
- Initialize pnpm monorepo: `apps/desktop`, `apps/server`, `packages/shared`.
- Configure TypeScript strict, ESLint, Prettier, Husky.
- Set up Vite + React + Tailwind + shadcn in desktop.
- Set up Fastify + Prisma in server.
- Docker-compose for local Postgres (dev only; prod uses installed PG).
- Shared Zod schemas package.
- README with dev setup.

**Deliverable**: `pnpm dev` runs desktop + server + db.

### Phase 1 — System Analysis & Design (this document)
- Finalize ambiguities with stakeholders (questions above).
- Confirm deployment mode.
- Freeze v1 scope.

### Phase 2 — Foundation
- Prisma schema + initial migration.
- Seed: roles, default shifts, defect categories, admin user.
- Auth: login, JWT, role middleware, password change.
- User management (admin).
- Settings (company, TZ, shifts).
- Design system: sidebar, topbar, layout, theme tokens, loading/empty/error states.
- IPC bridge (preload) + API client.

### Phase 3 — Core Production
- Machine CRUD + assignment + targets.
- Shift management + night-crossing logic.
- Production entry (multi-entry, validation).
- Automatic calculations (server-side).
- Machine dashboard (daily/weekly/monthly).
- Department overview dashboard with charts.

### Phase 4 — Operational Modules
- Daily task management.
- Defect management + reconciliation.
- Downtime management.
- Production targets + achievement.
- Audit logs viewer + correction workflow.

### Phase 5 — Reporting
- Daily/weekly/monthly/department/shift/defect/downtime reports.
- Excel export (ExcelJS).
- PDF export (pdfkit).
- Export templates with company header.

### Phase 6 — Deployment & Hardening
- Backup/restore (pg_dump wrapper) + scheduling.
- Network status detection + offline UX.
- Performance optimization + indexes.
- Security review.
- Automated tests (unit for calc, integration for API, E2E smoke).
- Electron Builder config + NSIS installer.
- Documentation: install, config, backup, user guide.

---

## 6. Module → File Layout (planned)

```
smartcard-production-manager/
├── apps/
│   ├── desktop/                 # Electron + React
│   │   ├── src/
│   │   │   ├── main/            # Electron main process (window, IPC, server launcher)
│   │   │   ├── preload/         # typed bridge
│   │   │   └── renderer/        # React app
│   │   │       ├── components/  # shared UI
│   │   │       ├── features/    # feature modules (machines, production, ...)
│   │   │       ├── layouts/
│   │   │       ├── lib/         # api client, utils
│   │   │       └── routes/
│   │   └── electron-builder.yml
│   └── server/                  # Fastify backend
│       ├── src/
│       │   ├── plugins/         # auth, prisma, etc.
│       │   ├── routes/          # HTTP routes
│       │   ├── services/        # business logic
│       │   ├── repositories/
│       │   └── utils/
│       └── prisma/
│           ├── schema.prisma
│           ├── migrations/
│           └── seed.ts
├── packages/
│   └── shared/                  # Zod schemas, types, constants
├── docs/
│   ├── ROADMAP.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── DEPLOYMENT.md
│   ├── USER_GUIDE.md
│   └── API.md
├── pnpm-workspace.yaml
└── package.json
```

---

## 7. Testing Strategy

- **Unit (Vitest)**: calculation functions (totals, defect rate, night-shift date attribution, week boundaries Monday–Sunday, aggregation helpers).
- **Integration (Vitest + test DB)**: API routes with real Postgres (testcontainers or local test DB), auth, permissions, concurrent submissions.
- **E2E (Playwright, optional)**: critical flows — login, production entry, report export.
- **Reconciliation tests**: department totals == sum of machine totals; defect sums == bad qty.
- **Backup/restore drill**: documented manual test in Phase 6.

---

## 8. Performance & Reliability Notes

- Indexes on all FK + date columns used in filters.
- Pagination on list endpoints (default 50).
- Server-side aggregation only; never aggregate in renderer for reports.
- Connection pooling via Prisma (default 10).
- Graceful shutdown + DB connection cleanup.
- Health endpoint `/health` for client status polling.
- All mutations wrapped in transactions where multi-table.

---

## 9. Out of Scope for v1 (documented)

- Cloud sync / multi-site replication.
- Mobile app.
- Real-time push (websockets) — polling is sufficient.
- MFA.
- Offline mutation queue (outbox) — v2.
- Multi-language (i18n) — English only v1, structure for future.
- Barcode/RFID integration.

---

## 10. Immediate Next Steps

1. **Confirm ambiguities** (Section 1.4) with the user/stakeholders before coding business rules.
2. **Confirm deployment mode** (single-computer pilot first recommended).
3. **Confirm company timezone and shift times**.
4. Then proceed to **Phase 0 scaffolding**.

> Per strict engineering instructions, no code will be written until architecture, DB model, and roadmap are approved. This document is that deliverable.
---

**Status**: Implementation complete (Phases 0–6). Server + desktop typecheck and tests pass. Postgres dev cluster seeded. See docs/ for setup.
EOF
echo done