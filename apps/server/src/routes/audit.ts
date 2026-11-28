// apps/server/src/routes/audit.ts
import type { FastifyPluginAsync } from "fastify";
import { prisma } from "../lib/prisma.js";
import { paginationSchema } from "@scpm/shared";
import { Permission } from "@scpm/shared";

const routes: FastifyPluginAsync = async (app) => {
  app.get("/", { preHandler: app.requirePermission(Permission.AUDIT_READ) as any }, async (request: any) => {
    const q = paginationSchema.parse(request.query ?? {});
    const skip = (q.page - 1) * q.pageSize;
    const where: any = {};
    if (request.query?.entityType) where.entityType = request.query.entityType;
    if (request.query?.entityId) where.entityId = request.query.entityId;
    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: q.pageSize,
        include: { user: { select: { id: true, fullName: true, email: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.auditLog.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  });
};

export default routes;
