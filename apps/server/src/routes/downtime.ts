// apps/server/src/routes/downtime.ts
import type { FastifyPluginAsync } from "fastify";
import { prisma } from "../lib/prisma.js";
import { downtimeCreateSchema, paginationSchema } from "@scpm/shared";
import { Permission } from "@scpm/shared";
import { writeAudit } from "../lib/audit.js";
import { AuditAction } from "@scpm/shared";

const routes: FastifyPluginAsync = async (app) => {
  app.get("/", { preHandler: app.requirePermission(Permission.DOWNTIME_READ) as any }, async (request: any) => {
    const q = paginationSchema.parse(request.query ?? {});
    const skip = (q.page - 1) * q.pageSize;
    const where: any = {};
    if (request.query?.machineId) where.machineId = request.query.machineId;
    if (request.query?.from || request.query?.to) {
      where.productionDate = {};
      if (request.query?.from) where.productionDate.gte = new Date(request.query.from);
      if (request.query?.to) where.productionDate.lte = new Date(request.query.to);
    }
    const [items, total] = await Promise.all([
      prisma.machineDowntime.findMany({
        where,
        skip,
        take: q.pageSize,
        include: { machine: true, shift: true, operator: { select: { id: true, fullName: true } } },
        orderBy: { startTime: "desc" },
      }),
      prisma.machineDowntime.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  });

  app.post("/", { preHandler: app.requirePermission(Permission.DOWNTIME_CREATE) as any }, async (request: any, reply) => {
    const parsed = downtimeCreateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const d = parsed.data;
    const start = new Date(d.startTime);
    const end = new Date(d.endTime);
    const durationMinutes = Math.round((end.getTime() - start.getTime()) / 60000);
    const rec = await prisma.machineDowntime.create({
      data: {
        machineId: d.machineId,
        productionDate: new Date(d.productionDate),
        shiftId: d.shiftId,
        startTime: start,
        endTime: end,
        durationMinutes,
        reason: d.reason,
        operatorId: request.currentUser.id,
        notes: d.notes,
      },
    });
    await writeAudit({ entityType: "MachineDowntime", entityId: rec.id, action: AuditAction.CREATE, userId: request.currentUser.id, after: rec });
    return rec;
  });

  app.patch("/:id", { preHandler: app.requirePermission(Permission.DOWNTIME_UPDATE) as any }, async (request: any, reply) => {
    const before = await prisma.machineDowntime.findUnique({ where: { id: request.params.id } });
    if (!before) return reply.code(404).send({ error: "Not found" });
    const d = request.body as any;
    const data: any = { ...d };
    if (d.startTime) data.startTime = new Date(d.startTime);
    if (d.endTime) data.endTime = new Date(d.endTime);
    if (data.startTime || data.endTime) {
      const s = data.startTime ?? before.startTime;
      const e = data.endTime ?? before.endTime;
      data.durationMinutes = Math.round((new Date(e).getTime() - new Date(s).getTime()) / 60000);
    }
    const updated = await prisma.machineDowntime.update({ where: { id: request.params.id }, data });
    await writeAudit({ entityType: "MachineDowntime", entityId: updated.id, action: AuditAction.UPDATE, userId: request.currentUser.id, before, after: updated });
    return updated;
  });

  app.delete("/:id", { preHandler: app.requirePermission(Permission.DOWNTIME_UPDATE) as any }, async (request: any, reply) => {
    const before = await prisma.machineDowntime.findUnique({ where: { id: request.params.id } });
    if (!before) return reply.code(404).send({ error: "Not found" });
    await prisma.machineDowntime.delete({ where: { id: request.params.id } });
    await writeAudit({ entityType: "MachineDowntime", entityId: request.params.id, action: AuditAction.DELETE, userId: request.currentUser.id, before });
    return { ok: true };
  });
};

export default routes;
