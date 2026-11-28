// apps/server/src/routes/users.ts
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { hashPassword } from "../lib/password.js";
import { userCreateSchema, userUpdateSchema, paginationSchema } from "@scpm/shared";
import { Permission } from "@scpm/shared";
import { writeAudit } from "../lib/audit.js";
import { AuditAction } from "@scpm/shared";

const routes: FastifyPluginAsync = async (app) => {
  app.get("/", { preHandler: app.requirePermission(Permission.USER_READ) as any }, async (request: any) => {
    const q = paginationSchema.parse(request.query ?? {});
    const skip = (q.page - 1) * q.pageSize;
    const [items, total] = await Promise.all([
      prisma.user.findMany({
        skip,
        take: q.pageSize,
        include: { role: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.count(),
    ]);
    return { items: items.map(sanitizeUser), total, page: q.page, pageSize: q.pageSize };
  });

  app.post("/", { preHandler: app.requirePermission(Permission.USER_CREATE) as any }, async (request: any, reply) => {
    const parsed = userCreateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const d = parsed.data;
    const role = await prisma.role.findUnique({ where: { code: d.roleCode } });
    if (!role) return reply.code(400).send({ error: "Invalid role" });
    const exists = await prisma.user.findUnique({ where: { email: d.email } });
    if (exists) return reply.code(409).send({ error: "Email already in use" });
    const user = await prisma.user.create({
      data: {
        email: d.email,
        fullName: d.fullName,
        passwordHash: await hashPassword(d.password),
        roleId: role.id,
        isActive: d.isActive,
      },
      include: { role: true },
    });
    await writeAudit({
      entityType: "User",
      entityId: user.id,
      action: AuditAction.CREATE,
      userId: request.currentUser.id,
      after: { email: user.email, fullName: user.fullName, role: user.role.code },
    });
    return sanitizeUser(user);
  });

  app.patch("/:id", { preHandler: app.requirePermission(Permission.USER_UPDATE) as any }, async (request: any, reply) => {
    const parsed = userUpdateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const d = parsed.data;
    const before = await prisma.user.findUnique({ where: { id: request.params.id }, include: { role: true } });
    if (!before) return reply.code(404).send({ error: "Not found" });
    const data: any = {};
    if (d.fullName !== undefined) data.fullName = d.fullName;
    if (d.isActive !== undefined) data.isActive = d.isActive;
    if (d.roleCode !== undefined) {
      const role = await prisma.role.findUnique({ where: { code: d.roleCode } });
      if (!role) return reply.code(400).send({ error: "Invalid role" });
      data.roleId = role.id;
    }
    const updated = await prisma.user.update({
      where: { id: request.params.id },
      data,
      include: { role: true },
    });
    await writeAudit({
      entityType: "User",
      entityId: updated.id,
      action: AuditAction.UPDATE,
      userId: request.currentUser.id,
      before: sanitizeUser(before),
      after: sanitizeUser(updated),
    });
    return sanitizeUser(updated);
  });

  app.delete("/:id", { preHandler: app.requirePermission(Permission.USER_DELETE) as any }, async (request: any, reply) => {
    const before = await prisma.user.findUnique({ where: { id: request.params.id } });
    if (!before) return reply.code(404).send({ error: "Not found" });
    await prisma.user.update({ where: { id: request.params.id }, data: { isActive: false } });
    await writeAudit({
      entityType: "User",
      entityId: request.params.id,
      action: AuditAction.DELETE,
      userId: request.currentUser.id,
      before,
    });
    return { ok: true };
  });
};

function sanitizeUser(u: any) {
  const { passwordHash, ...rest } = u;
  return rest;
}

export default routes;
