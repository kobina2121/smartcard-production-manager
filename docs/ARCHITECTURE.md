# Architecture

## Overview
SmartCard Production Manager is an offline-first desktop application for production reporting across Milling & Embedding and Printing / Serialization machine categories. Each category contains subcategories for machine types, with individual machines registered under those subcategories. It uses Electron for the desktop shell, React+Vite for the UI, Fastify+Prisma for the backend, and PostgreSQL for storage.

## Deployment Modes

### Single-Computer (pilot)
Electron client + Fastify backend + PostgreSQL on one machine. Start Postgres, then `npm run start` in apps/server, then launch Electron.

### Multi-Computer (LAN)
One machine hosts PostgreSQL + backend (server mode). Other machines run the Electron client only, configured with `SCPM_SERVER_URL=http://<server-ip>:4000`. All clients share the central DB.

### Standalone
Each machine has its own DB. Data does not sync. UI labels standalone mode. Not recommended for production.

## Security
- Context isolation ON, nodeIntegration OFF, sandbox ON.
- Preload exposes only `getServerUrl`.
- Backend validates all input (Zod) and enforces role permissions.
- Passwords hashed with bcrypt (cost 12).
- JWT auth with 8h expiry.

## Offline Behavior
Client polls `/health` every 15s. Mutations disabled when offline. No silent queuing in v1.

## Data Flow
Renderer -> fetch (HTTP) -> Fastify routes -> services -> Prisma -> PostgreSQL. All aggregation is server-side SQL over `ProductionRecord`.
EOF
