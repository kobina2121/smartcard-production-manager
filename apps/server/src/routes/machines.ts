// apps/server/src/routes/machines.ts
import type { FastifyPluginAsync } from "fastify";
import { prisma } from "../lib/prisma.js";
import { machineCreateSchema, machineUpdateSchema, paginationSchema } from "@scpm/shared";
import { Permission } from "@scpm/shared";
import { writeAudit } from "../lib/audit.js";
import { AuditAction } from "@scpm/shared";

const routes: FastifyPluginAsync = async (app) => {
  app.get("/", { preHandler: app.requirePermission(Permission.MACHINE_READ) as any }, async (request: any) => {
    const q = paginationSchema.parse(request.query ?? {});
    const skip = (q.page - 1) * q.pageSize;
    const [items, total] = await Promise.all([
      prisma.machine.findMany({
        skip,
        take: q.pageSize,
        include: { assignedOperator: { select: { id: true, fullName: true, email: true } } },
        orderBy: { code: "asc" },
      }),
      prisma.machine.count(),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  });

  app.get("/:id", { preHandler: app.requirePermission(Permission.MACHINE_READ) as any }, async (request: any, reply) => {
    const m = await prisma.machine.findUnique({
      where: { id: request.params.id },
      include: { assignedOperator: { select: { id: true, fullName: true, email: true } } },
    });
    if (!m) return reply.code(404).send({ error: "Not found" });
    return m;
  });

  app.post("/", { preHandler: app.requirePermission(Permission.MACHINE_CREATE) as any }, async (request: any, reply) => {
    const parsed = machineCreateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const d = parsed.data;
    const exists = await prisma.machine.findUnique({ where: { code: d.code } });
    if (exists) return reply.code(409).send({ error: "Machine code already exists" });
    const machine = await prisma.machine.create({
      data: {
        code: d.code,
        name: d.name,
        machineCategory: d.machineCategory,
        subcategory: d.subcategory,
        description: d.description,
        status: d.status,
        assignedOperatorId: d.assignedOperatorId ?? null,
      },
    });
    await writeAudit({
      entityType: "Machine",
      entityId: machine.id,
      action: AuditAction.CREATE,
      userId: request.currentUser.id,
      after: machine,
    });
    return machine;
  });

  app.patch("/:id", { preHandler: app.requirePermission(Permission.MACHINE_UPDATE) as any }, async (request: any, reply) => {
    const parsed = machineUpdateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const d = parsed.data;
    const before = await prisma.machine.findUnique({ where: { id: request.params.id } });
    if (!before) return reply.code(404).send({ error: "Not found" });
    if (d.code && d.code !== before.code) {
      const duplicate = await prisma.machine.findUnique({ where: { code: d.code } });
      if (duplicate) return reply.code(409).send({ error: "Machine code already exists" });
    }
    const data: any = { ...d };
    if (d.status === "INACTIVE" && before.status !== "INACTIVE") data.deactivatedAt = new Date();
    if (d.status && d.status !== "INACTIVE" && before.status === "INACTIVE") data.deactivatedAt = null;
    const updated = await prisma.machine.update({ where: { id: request.params.id }, data });
    await writeAudit({
      entityType: "Machine",
      entityId: updated.id,
      action: AuditAction.UPDATE,
      userId: request.currentUser.id,
      before,
      after: updated,
    });
    return updated;
  });

  app.get("/:id/dashboard", { preHandler: app.requirePermission(Permission.MACHINE_READ) as any }, async (request: any, reply) => {
    const machineId = request.params.id;
    const machine = await prisma.machine.findUnique({ where: { id: machineId } });
    if (!machine) return reply.code(404).send({ error: "Not found" });
    // Today's stats
    const tz = (await prisma.systemSettings.findUnique({ where: { id: "singleton" } }))?.timezone ?? "UTC";
    const today = new Date(); // server date; ideally tz-aware
    const dateStr = today.toISOString().slice(0, 10);
    const records = await prisma.productionRecord.findMany({
      where: { machineId, productionDate: new Date(dateStr), isDeleted: false },
      include: { shift: true },
    });
    let good = 0,
      bad = 0;
    const byShift: Record<string, { good: number; bad: number }> = {};
    for (const r of records) {
      good += r.goodQty;
      bad += r.badQty;
      const key = r.shift.code;
      byShift[key] = byShift[key] || { good: 0, bad: 0 };
      byShift[key].good += r.goodQty;
      byShift[key].bad += r.badQty;
    }
    const total = good + bad;
    return {
      machine,
      today: {
        date: dateStr,
        good,
        bad,
        total,
        goodRate: total ? Math.round((good / total) * 10000) / 100 : 0,
        defectRate: total ? Math.round((bad / total) * 10000) / 100 : 0,
        byShift,
      },
    };
  });
};

export default routes;
