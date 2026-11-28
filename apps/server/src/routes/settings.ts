// apps/server/src/routes/settings.ts
import type { FastifyPluginAsync } from "fastify";
import { prisma } from "../lib/prisma.js";
import { settingsUpdateSchema } from "@scpm/shared";
import { Permission } from "@scpm/shared";
import { writeAudit } from "../lib/audit.js";
import { AuditAction } from "@scpm/shared";

const routes: FastifyPluginAsync = async (app) => {
  app.get("/", { preHandler: app.requirePermission(Permission.SETTINGS_READ) as any }, async () => {
    let s = await prisma.systemSettings.findUnique({ where: { id: "singleton" } });
    if (!s) s = await prisma.systemSettings.create({ data: { id: "singleton" } });
    return s;
  });

  app.patch("/", { preHandler: app.requirePermission(Permission.SETTINGS_UPDATE) as any }, async (request: any, reply) => {
    const parsed = settingsUpdateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const before = await prisma.systemSettings.findUnique({ where: { id: "singleton" } });
    const updated = await prisma.systemSettings.upsert({
      where: { id: "singleton" },
      create: { id: "singleton", ...parsed.data },
      update: parsed.data,
    });
    await writeAudit({ entityType: "SystemSettings", entityId: "singleton", action: AuditAction.UPDATE, userId: request.currentUser.id, before, after: updated });
    return updated;
  });
};

export default routes;
