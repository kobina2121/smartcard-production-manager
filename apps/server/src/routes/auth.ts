// apps/server/src/routes/auth.ts
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { verifyPassword, hashPassword } from "../lib/password.js";
import { loginSchema, changePasswordSchema } from "@scpm/shared";
import { writeAudit } from "../lib/audit.js";
import { AuditAction } from "@scpm/shared";

const routes: FastifyPluginAsync = async (app) => {
  app.post("/login", async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email }, include: { role: true } });
    if (!user || !user.isActive) return reply.code(401).send({ error: "Invalid credentials" });
    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) return reply.code(401).send({ error: "Invalid credentials" });
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const token = app.jwt.sign({ sub: user.id, role: user.role.code });
    await writeAudit({
      entityType: "User",
      entityId: user.id,
      action: AuditAction.LOGIN,
      userId: user.id,
      ipAddress: request.ip,
    });
    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role.code,
      },
    };
  });

  app.get("/me", { preHandler: app.requireAuth as any }, async (request: any) => {
    const u = request.currentUser;
    return { id: u.id, email: u.email, fullName: u.fullName, role: u.role.code };
  });

  app.post("/change-password", { preHandler: app.requireAuth as any }, async (request: any, reply) => {
    const parsed = changePasswordSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const u = request.currentUser;
    const ok = await verifyPassword(parsed.data.currentPassword, u.passwordHash);
    if (!ok) return reply.code(400).send({ error: "Current password incorrect" });
    await prisma.user.update({
      where: { id: u.id },
      data: { passwordHash: await hashPassword(parsed.data.newPassword) },
    });
    return { ok: true };
  });
};

export default routes;
