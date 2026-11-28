// apps/server/src/routes/backup.ts
import type { FastifyPluginAsync } from "fastify";
import { spawn } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { prisma } from "../lib/prisma.js";
import { Permission } from "@scpm/shared";
import { writeAudit } from "../lib/audit.js";
import { AuditAction } from "@scpm/shared";

const routes: FastifyPluginAsync = async (app) => {
  app.get("/history", { preHandler: app.requirePermission(Permission.BACKUP_MANAGE) as any }, async () => {
    return prisma.backupRecord.findMany({ orderBy: { startedAt: "desc" }, take: 100 });
  });

  app.post("/create", { preHandler: app.requirePermission(Permission.BACKUP_MANAGE) as any }, async (request: any, reply) => {
    const settings = await prisma.systemSettings.findUnique({ where: { id: "singleton" } });
    const backupPath = settings?.backupPath || join(process.env.SCPM_DATA_DIR || process.cwd(), "backups");
    try {
      mkdirSync(backupPath, { recursive: true });
    } catch {
      // ignore
    }
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filePath = join(backupPath, `scpm-backup-${timestamp}.sql`);
    const rec = await prisma.backupRecord.create({
      data: { filePath, status: "IN_PROGRESS", triggeredBy: request.currentUser.id },
    });

    const dbUrl = process.env.DATABASE_URL!;
    // parse url
    const url = new URL(dbUrl);
    const env = {
      ...process.env,
      PGPASSWORD: decodeURIComponent(url.password),
    };
    const args = [
      "-h", url.hostname,
      "-p", url.port || "5432",
      "-U", url.username,
      "-d", url.pathname.replace(/^\//, ""),
      "-f", filePath,
      "--no-owner",
      "--no-acl",
    ];

    const result = await new Promise<{ ok: boolean; err?: string }>((resolve) => {
      const pgDump = process.env.SCPM_PG_BIN_DIR
        ? join(process.env.SCPM_PG_BIN_DIR, process.platform === "win32" ? "pg_dump.exe" : "pg_dump")
        : "pg_dump";
      const proc = spawn(pgDump, args, { env });
      let stderr = "";
      proc.stderr.on("data", (d) => (stderr += d.toString()));
      proc.on("close", (code) => {
        if (code === 0) resolve({ ok: true });
        else resolve({ ok: false, err: stderr || `pg_dump exited ${code}` });
      });
      proc.on("error", (e) => resolve({ ok: false, err: e.message }));
    });

    if (result.ok) {
      let size: bigint | null = null;
      try {
        size = BigInt(statSync(filePath).size);
      } catch {
        // ignore
      }
      const updated = await prisma.backupRecord.update({
        where: { id: rec.id },
        data: { status: "SUCCESS", completedAt: new Date(), sizeBytes: size },
      });
      await prisma.systemSettings.update({ where: { id: "singleton" }, data: { lastBackupAt: new Date() } });
      await writeAudit({ entityType: "Backup", entityId: rec.id, action: AuditAction.CREATE, userId: request.currentUser.id, after: updated });
      return updated;
    }
    const updated = await prisma.backupRecord.update({
      where: { id: rec.id },
      data: { status: "FAILED", completedAt: new Date(), errorMessage: result.err },
    });
    return reply.code(500).send(updated);
  });

  app.post("/restore", { preHandler: app.requirePermission(Permission.BACKUP_MANAGE) as any }, async (request: any, reply) => {
    const { filePath } = (request.body as any) ?? {};
    if (!filePath) return reply.code(400).send({ error: "filePath required" });
    const dbUrl = process.env.DATABASE_URL!;
    const url = new URL(dbUrl);
    const env = { ...process.env, PGPASSWORD: decodeURIComponent(url.password) };
    const args = [
      "-h", url.hostname,
      "-p", url.port || "5432",
      "-U", url.username,
      "-d", url.pathname.replace(/^\//, ""),
      "-f", filePath,
    ];
    const result = await new Promise<{ ok: boolean; err?: string }>((resolve) => {
      const psql = process.env.SCPM_PG_BIN_DIR
        ? join(process.env.SCPM_PG_BIN_DIR, process.platform === "win32" ? "psql.exe" : "psql")
        : "psql";
      const proc = spawn(psql, args, { env });
      let stderr = "";
      proc.stderr.on("data", (d) => (stderr += d.toString()));
      proc.on("close", (code) => {
        if (code === 0) resolve({ ok: true });
        else resolve({ ok: false, err: stderr || `psql exited ${code}` });
      });
      proc.on("error", (e) => resolve({ ok: false, err: e.message }));
    });
    if (!result.ok) return reply.code(500).send({ error: result.err });
    await writeAudit({ entityType: "Backup", entityId: filePath, action: AuditAction.UPDATE, userId: request.currentUser.id, after: { restored: filePath } });
    return { ok: true };
  });
};

export default routes;
