// apps/server/src/routes/defectCategories.ts
import type { FastifyPluginAsync } from "fastify";
import { prisma } from "../lib/prisma.js";
import { defectCategoryCreateSchema, defectCategoryUpdateSchema } from "@scpm/shared";
import { Permission } from "@scpm/shared";
import { writeAudit } from "../lib/audit.js";
import { AuditAction } from "@scpm/shared";

const routes: FastifyPluginAsync = async (app) => {
  app.get("/", { preHandler: app.requirePermission(Permission.DEFECT_READ) as any }, async () => {
    return prisma.defectCategory.findMany({ orderBy: { sortOrder: "asc" } });
  });

  app.post("/", { preHandler: app.requirePermission(Permission.DEFECT_MANAGE) as any }, async (request: any, reply) => {
    const parsed = defectCategoryCreateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const d = parsed.data;
    const exists = await prisma.defectCategory.findUnique({ where: { code: d.code } });
    if (exists) return reply.code(409).send({ error: "Code exists" });
    const c = await prisma.defectCategory.create({ data: d });
    await writeAudit({ entityType: "DefectCategory", entityId: c.id, action: AuditAction.CREATE, userId: request.currentUser.id, after: c });
    return c;
  });

  app.patch("/:id", { preHandler: app.requirePermission(Permission.DEFECT_MANAGE) as any }, async (request: any, reply) => {
    const parsed = defectCategoryUpdateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const before = await prisma.defectCategory.findUnique({ where: { id: request.params.id } });
    if (!before) return reply.code(404).send({ error: "Not found" });
    const updated = await prisma.defectCategory.update({ where: { id: request.params.id }, data: parsed.data });
    await writeAudit({ entityType: "DefectCategory", entityId: updated.id, action: AuditAction.UPDATE, userId: request.currentUser.id, before, after: updated });
    return updated;
  });
};

export default routes;
