// apps/server/src/routes/targets.ts
import type { FastifyPluginAsync } from "fastify";
import { prisma } from "../lib/prisma.js";
import { targetCreateSchema } from "@scpm/shared";
import { Permission } from "@scpm/shared";
import { writeAudit } from "../lib/audit.js";
import { AuditAction } from "@scpm/shared";

const routes: FastifyPluginAsync = async (app) => {
  app.get("/", { preHandler: app.requirePermission(Permission.TARGET_READ) as any }, async (request: any) => {
    const where: any = {};
    if (request.query?.machineId) where.machineId = request.query.machineId;
    return prisma.productionTarget.findMany({
      where,
      include: { machine: true, shift: true },
      orderBy: { createdAt: "desc" },
    });
  });

  app.post("/", { preHandler: app.requirePermission(Permission.TARGET_MANAGE) as any }, async (request: any, reply) => {
    const parsed = targetCreateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const d = parsed.data;
    const t = await prisma.productionTarget.create({
      data: {
        machineId: d.machineId,
        shiftId: d.shiftId ?? null,
        productionDate: d.productionDate ? new Date(d.productionDate) : null,
        targetQty: d.targetQty,
        effectiveFrom: d.effectiveFrom ? new Date(d.effectiveFrom) : null,
        effectiveTo: d.effectiveTo ? new Date(d.effectiveTo) : null,
        createdById: request.currentUser.id,
      },
    });
    await writeAudit({ entityType: "ProductionTarget", entityId: t.id, action: AuditAction.CREATE, userId: request.currentUser.id, after: t });
    return t;
  });

  app.patch("/:id", { preHandler: app.requirePermission(Permission.TARGET_MANAGE) as any }, async (request: any, reply) => {
    const before = await prisma.productionTarget.findUnique({ where: { id: request.params.id } });
    if (!before) return reply.code(404).send({ error: "Not found" });
    const updated = await prisma.productionTarget.update({ where: { id: request.params.id }, data: request.body as any });
    await writeAudit({ entityType: "ProductionTarget", entityId: updated.id, action: AuditAction.UPDATE, userId: request.currentUser.id, before, after: updated });
    return updated;
  });

  app.delete("/:id", { preHandler: app.requirePermission(Permission.TARGET_MANAGE) as any }, async (request: any, reply) => {
    const before = await prisma.productionTarget.findUnique({ where: { id: request.params.id } });
    if (!before) return reply.code(404).send({ error: "Not found" });
    await prisma.productionTarget.delete({ where: { id: request.params.id } });
    await writeAudit({ entityType: "ProductionTarget", entityId: request.params.id, action: AuditAction.DELETE, userId: request.currentUser.id, before });
    return { ok: true };
  });
};

export default routes;
