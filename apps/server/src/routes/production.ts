// apps/server/src/routes/production.ts
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { productionEntrySchema, productionUpdateSchema, paginationSchema, reportQuerySchema } from "@scpm/shared";
import { Permission } from "@scpm/shared";
import { writeAudit } from "../lib/audit.js";
import { AuditAction } from "@scpm/shared";
import { defectReconciliationOk } from "@scpm/shared";

const routes: FastifyPluginAsync = async (app) => {
  // List
  app.get("/", { preHandler: app.requirePermission(Permission.PRODUCTION_READ) as any }, async (request: any) => {
    const q = paginationSchema.parse(request.query ?? {});
    const skip = (q.page - 1) * q.pageSize;
    const where: any = { isDeleted: false };
    if (request.query?.machineId) where.machineId = request.query.machineId;
    if (request.query?.shiftId) where.shiftId = request.query.shiftId;
    if (request.query?.from || request.query?.to) {
      where.productionDate = {};
      if (request.query?.from) where.productionDate.gte = new Date(request.query.from);
      if (request.query?.to) where.productionDate.lte = new Date(request.query.to);
    }
    const [items, total] = await Promise.all([
      prisma.productionRecord.findMany({
        where,
        skip,
        take: q.pageSize,
        include: { machine: true, shift: true, operator: { select: { id: true, fullName: true } }, defects: { include: { defectCategory: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.productionRecord.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  });

  // Create entry
  app.post("/", { preHandler: app.requirePermission(Permission.PRODUCTION_CREATE) as any }, async (request: any, reply) => {
    const parsed = productionEntrySchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const d = parsed.data;

    // defect reconciliation if provided
    if (d.defects && d.defects.length > 0) {
      const settings = await prisma.systemSettings.findUnique({ where: { id: "singleton" } });
      if (settings?.defectClassificationRequired) {
        if (!defectReconciliationOk(d.defects, d.badQty)) {
          return reply.code(400).send({ error: "Defect quantities must sum to bad card quantity" });
        }
      } else {
        // if provided, still reconcile
        const sum = d.defects.reduce((a, x) => a + x.quantity, 0);
        if (sum > 0 && sum !== d.badQty) {
          return reply.code(400).send({ error: "Defect quantities must sum to bad card quantity" });
        }
      }
    }

    const record = await prisma.$transaction(async (tx) => {
      const r = await tx.productionRecord.create({
        data: {
          machineId: d.machineId,
          shiftId: d.shiftId,
          productionDate: new Date(d.productionDate),
          goodQty: d.goodQty,
          badQty: d.badQty,
          notes: d.notes,
          operatorId: request.currentUser.id,
          createdById: request.currentUser.id,
        },
      });
      if (d.defects && d.defects.length > 0) {
        for (const def of d.defects) {
          if (def.quantity <= 0) continue;
          await tx.productionDefect.create({
            data: {
              productionRecordId: r.id,
              defectCategoryId: def.defectCategoryId,
              quantity: def.quantity,
              notes: def.notes,
            },
          });
        }
      }
      return r;
    });

    await writeAudit({
      entityType: "ProductionRecord",
      entityId: record.id,
      action: AuditAction.CREATE,
      userId: request.currentUser.id,
      after: { ...record, goodQty: record.goodQty, badQty: record.badQty },
    });

    return record;
  });

  // Get one
  app.get("/:id", { preHandler: app.requirePermission(Permission.PRODUCTION_READ) as any }, async (request: any, reply) => {
    const r = await prisma.productionRecord.findUnique({
      where: { id: request.params.id },
      include: { machine: true, shift: true, operator: { select: { id: true, fullName: true } }, defects: { include: { defectCategory: true } } },
    });
    if (!r) return reply.code(404).send({ error: "Not found" });
    return r;
  });

  // Update (correction)
  app.patch("/:id", { preHandler: app.requirePermission(Permission.PRODUCTION_UPDATE_OWN) as any }, async (request: any, reply) => {
    const parsed = productionUpdateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const d = parsed.data;
    const record = await prisma.productionRecord.findUnique({ where: { id: request.params.id } });
    if (!record || record.isDeleted) return reply.code(404).send({ error: "Not found" });

    // permission: own vs any
    const role = request.currentUser.role.code;
    const isOwner = record.operatorId === request.currentUser.id || record.createdById === request.currentUser.id;
    const canAny = role === "ADMIN" || role === "SUPERVISOR";
    if (!isOwner && !canAny) return reply.code(403).send({ error: "Forbidden" });
    if (!isOwner && role === "OPERATOR") return reply.code(403).send({ error: "Forbidden" });
    // operators only same day
    if (role === "OPERATOR") {
      const created = record.createdAt.toISOString().slice(0, 10);
      const today = new Date().toISOString().slice(0, 10);
      if (created !== today) return reply.code(403).send({ error: "Can only edit entries created today" });
    }

    const before = { ...record };
    const nextGoodQty = d.goodQty ?? record.goodQty;
    const nextBadQty = d.badQty ?? record.badQty;
    if (nextGoodQty + nextBadQty <= 0) {
      return reply.code(400).send({ error: "At least one card must be recorded. Delete the entry if it should be removed." });
    }

    // defect reconciliation
    if (d.defects) {
      const sum = d.defects.reduce((a, x) => a + x.quantity, 0);
      if (sum > 0 && sum !== nextBadQty) {
        return reply.code(400).send({ error: "Defect quantities must sum to bad card quantity" });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.productionRecord.update({
        where: { id: record.id },
        data: {
          machineId: d.machineId ?? record.machineId,
          shiftId: d.shiftId ?? record.shiftId,
          productionDate: d.productionDate ? new Date(d.productionDate) : record.productionDate,
          goodQty: d.goodQty ?? record.goodQty,
          badQty: d.badQty ?? record.badQty,
          notes: d.notes ?? record.notes,
          updatedById: request.currentUser.id,
          correctionReason: d.reason,
        },
      });
      if (d.defects) {
        await tx.productionDefect.deleteMany({ where: { productionRecordId: record.id } });
        for (const def of d.defects) {
          if (def.quantity <= 0) continue;
          await tx.productionDefect.create({
            data: {
              productionRecordId: record.id,
              defectCategoryId: def.defectCategoryId,
              quantity: def.quantity,
              notes: def.notes,
            },
          });
        }
      }
      return u;
    });

    await writeAudit({
      entityType: "ProductionRecord",
      entityId: record.id,
      action: AuditAction.CORRECTION,
      userId: request.currentUser.id,
      before,
      after: updated,
      reason: d.reason,
    });

    return updated;
  });

  // Soft delete
  app.delete("/:id", { preHandler: app.requirePermission(Permission.PRODUCTION_DELETE) as any }, async (request: any, reply) => {
    const record = await prisma.productionRecord.findUnique({ where: { id: request.params.id } });
    if (!record || record.isDeleted) return reply.code(404).send({ error: "Not found" });
    await prisma.productionRecord.update({ where: { id: record.id }, data: { isDeleted: true, correctionReason: "Deleted" } });
    await writeAudit({
      entityType: "ProductionRecord",
      entityId: record.id,
      action: AuditAction.DELETE,
      userId: request.currentUser.id,
      before: record,
    });
    return { ok: true };
  });
};

export default routes;
