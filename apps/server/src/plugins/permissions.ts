// apps/server/src/plugins/permissions.ts
import fp from "fastify-plugin";
import { prisma } from "../lib/prisma.js";
import { hasPermission, type Permission, RoleCode } from "@scpm/shared";

export default fp(async (app) => {
  app.decorate("requireAuth", async (request: any, reply: any) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.code(401).send({ error: "Unauthorized" });
    }
    const user = await prisma.user.findUnique({
      where: { id: request.user.sub },
      include: { role: true },
    });
    if (!user || !user.isActive) {
      return reply.code(401).send({ error: "Account inactive or not found" });
    }
    request.currentUser = user;
  });

  app.decorate("requirePermission", (perm: Permission) => {
    return async (request: any, reply: any) => {
      await app.requireAuth(request, reply);
      if (reply.sent) return;
      const role = request.currentUser.role.code as RoleCode;
      if (!hasPermission(role, perm)) {
        return reply.code(403).send({ error: "Forbidden" });
      }
    };
  });
});
