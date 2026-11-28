// apps/server/src/index.ts
import Fastify from "fastify";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import cors from "@fastify/cors";
import { config } from "./config.js";
import authPlugin from "./plugins/auth.js";
import permissionsPlugin from "./plugins/permissions.js";
import { prisma } from "./lib/prisma.js";

// Routes
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import machineRoutes from "./routes/machines.js";
import shiftRoutes from "./routes/shifts.js";
import productionRoutes from "./routes/production.js";
import defectCategoryRoutes from "./routes/defectCategories.js";
import taskRoutes from "./routes/tasks.js";
import downtimeRoutes from "./routes/downtime.js";
import targetRoutes from "./routes/targets.js";
import reportRoutes from "./routes/reports.js";
import settingsRoutes from "./routes/settings.js";
import auditRoutes from "./routes/audit.js";
import backupRoutes from "./routes/backup.js";
import healthRoutes from "./routes/health.js";
import { bootstrapLocalDatabase } from "./lib/bootstrap.js";

const app = Fastify({ logger: true });

await app.register(cors, { origin: config.corsOrigin, credentials: true });
await app.register(authPlugin);
await app.register(permissionsPlugin);

// Decorate request type
app.decorateRequest("currentUser", null);

await app.register(healthRoutes);
await app.register(authRoutes, { prefix: "/api/auth" });
await app.register(userRoutes, { prefix: "/api/users" });
await app.register(machineRoutes, { prefix: "/api/machines" });
await app.register(shiftRoutes, { prefix: "/api/shifts" });
await app.register(productionRoutes, { prefix: "/api/production" });
await app.register(defectCategoryRoutes, { prefix: "/api/defect-categories" });
await app.register(taskRoutes, { prefix: "/api/tasks" });
await app.register(downtimeRoutes, { prefix: "/api/downtime" });
await app.register(targetRoutes, { prefix: "/api/targets" });
await app.register(reportRoutes, { prefix: "/api/reports" });
await app.register(settingsRoutes, { prefix: "/api/settings" });
await app.register(auditRoutes, { prefix: "/api/audit" });
await app.register(backupRoutes, { prefix: "/api/backup" });

const start = async () => {
  try {
    const serverRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
    const schemaPath = resolve(serverRoot, "prisma/schema.prisma");
    const prismaCli = createRequire(import.meta.url).resolve("prisma/build/index.js");
    const migration = spawnSync(process.execPath, [prismaCli, "migrate", "deploy", "--schema", schemaPath], {
      cwd: serverRoot,
      env: { ...process.env, ...(process.versions.electron ? { ELECTRON_RUN_AS_NODE: "1" } : {}) },
      stdio: "inherit",
    });
    if (migration.error) throw migration.error;
    if (migration.status !== 0) throw new Error(`Database migrations failed (exit ${migration.status ?? "unknown"}).`);
    await bootstrapLocalDatabase(prisma);
    await app.listen({ port: config.port, host: config.host });
    app.log.info(`Server listening on ${config.host}:${config.port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

const shutdown = async () => {
  await app.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start();
