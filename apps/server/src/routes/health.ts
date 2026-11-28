// apps/server/src/routes/health.ts
import type { FastifyPluginAsync } from "fastify";
import { prisma } from "../lib/prisma.js";

const routes: FastifyPluginAsync = async (app) => {
  app.get("/health", async () => {
    let dbOk = true;
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      dbOk = false;
    }
    return { status: dbOk ? "ok" : "degraded", db: dbOk, time: new Date().toISOString() };
  });
};

export default routes;
