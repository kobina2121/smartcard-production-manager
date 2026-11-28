// apps/server/src/routes/shifts.ts
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { shiftUpdateSchema } from "@scpm/shared";
import { Permission } from "@scpm/shared";
import { writeAudit } from "../lib/audit.js";
import { AuditAction } from "@scpm/shared";

const routes: FastifyPluginAsync = async (app) => {
  app.get("/", { preHandler: app.requirePermission(Permission.MACHINE_READ) as any }, async () => {
    return prisma.shift.findMany({ orderBy: { sortOrder: "asc" } });
  });

  app.patch("/:id", { preHandler: app.requirePermission(Permission.SETTINGS_UPDATE) as any }, async (request: any, reply) => {
    const parsed = shiftUpdateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const d = parsed.data;
    const before = await prisma.shift.findUnique({ where: { id: request.params.id } });
    if (!before) return reply.code(404).send({ error: "Not found" });
    const data: any = { ...d };
    // derive crossesMidnight
    if (d.startTime || d.endTime) {
      const s = d.startTime ?? before.startTime;
      const e = d.endTime ?? before.endTime;
      data.crossesMidnight = s > e;
    }
    const updated = await prisma.shift.update({ where: { id: request.params.id }, data });
    await writeAudit({
      entityType: "Shift",
      entityId: updated.id,
      action: AuditAction.UPDATE,
      userId: request.currentUser.id,
      before,
      after: updated,
    });
    return updated;
  });

  // Suggest current shift + production date
  app.get("/current", { preHandler: app.requireAuth as any }, async (request: any) => {
    const settings = await prisma.systemSettings.findUnique({ where: { id: "singleton" } });
    const tz = settings?.timezone ?? "UTC";
    const shifts = await prisma.shift.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
    const wall = new Date(
      new Date().toLocaleString("en-US", { timeZone: tz }),
    );
    const mins = wall.getHours() * 60 + wall.getMinutes();
    let current = null;
    for (const sh of shifts) {
      const [shh, shmm] = sh.startTime.split(":").map(Number);
      const [ehh, emm] = sh.endTime.split(":").map(Number);
      const s = (shh ?? 0) * 60 + (shmm ?? 0);
      const e = (ehh ?? 0) * 60 + (emm ?? 0);
      let inShift = false;
      if (sh.crossesMidnight) {
        inShift = mins >= s || mins < e;
      } else {
        inShift = mins >= s && mins < e;
      }
      if (inShift) {
        current = sh;
        break;
      }
    }
    const prodDate = current
      ? (await import("../lib/shiftDate.js")).suggestProductionDate(tz, current)
      : new Date().toISOString().slice(0, 10);
    return { shift: current, productionDate: prodDate, timezone: tz };
  });
};

export default routes;
