// apps/server/src/routes/tasks.ts
import type { FastifyPluginAsync } from "fastify";
import { prisma } from "../lib/prisma.js";
import { taskCreateSchema, taskUpdateSchema, paginationSchema } from "@scpm/shared";
import { Permission } from "@scpm/shared";
import { writeAudit } from "../lib/audit.js";
import { AuditAction } from "@scpm/shared";

const routes: FastifyPluginAsync = async (app) => {
  app.get("/", { preHandler: app.requirePermission(Permission.TASK_READ) as any }, async (request: any) => {
    const q = paginationSchema.parse(request.query ?? {});
    const skip = (q.page - 1) * q.pageSize;
    const where: any = {};
    if (request.query?.machineId) where.machineId = request.query.machineId;
    if (request.query?.status) where.status = request.query.status;
    if (request.query?.from || request.query?.to) {
      where.productionDate = {};
      if (request.query?.from) where.productionDate.gte = new Date(request.query.from);
      if (request.query?.to) where.productionDate.lte = new Date(request.query.to);
    }
    const [items, total] = await Promise.all([
      prisma.productionTask.findMany({
        where,
        skip,
        take: q.pageSize,
        include: { machine: true, assignedOperator: { select: { id: true, fullName: true } }, shift: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.productionTask.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  });

  app.post("/", { preHandler: app.requirePermission(Permission.TASK_CREATE) as any }, async (request: any, reply) => {
    const parsed = taskCreateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const d = parsed.data;
    const task = await prisma.productionTask.create({
      data: {
        machineId: d.machineId,
        title: d.title,
        description: d.description,
        assignedOperatorId: d.assignedOperatorId ?? null,
        productionDate: new Date(d.productionDate),
        shiftId: d.shiftId,
        targetQty: d.targetQty,
        priority: d.priority,
        deadline: d.deadline ? new Date(d.deadline) : null,
      },
    });
    await writeAudit({ entityType: "ProductionTask", entityId: task.id, action: AuditAction.CREATE, userId: request.currentUser.id, after: task });
    return task;
  });

  app.patch("/:id", { preHandler: app.requirePermission(Permission.TASK_UPDATE) as any }, async (request: any, reply) => {
    const parsed = taskUpdateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const before = await prisma.productionTask.findUnique({ where: { id: request.params.id } });
    if (!before) return reply.code(404).send({ error: "Not found" });
    const d = parsed.data;
    const data: any = { ...d };
    if (d.deadline !== undefined) data.deadline = d.deadline ? new Date(d.deadline) : null;
    if (d.status === "COMPLETED" && !before.completedAt) data.completedAt = new Date();
    const updated = await prisma.productionTask.update({ where: { id: request.params.id }, data });
    await writeAudit({ entityType: "ProductionTask", entityId: updated.id, action: AuditAction.UPDATE, userId: request.currentUser.id, before, after: updated });
    return updated;
  });

  app.delete("/:id", { preHandler: app.requirePermission(Permission.TASK_DELETE) as any }, async (request: any, reply) => {
    const before = await prisma.productionTask.findUnique({ where: { id: request.params.id } });
    if (!before) return reply.code(404).send({ error: "Not found" });
    await prisma.productionTask.delete({ where: { id: request.params.id } });
    await writeAudit({ entityType: "ProductionTask", entityId: request.params.id, action: AuditAction.DELETE, userId: request.currentUser.id, before });
    return { ok: true };
  });
};

export default routes;
