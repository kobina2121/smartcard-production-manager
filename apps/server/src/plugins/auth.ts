// apps/server/src/plugins/auth.ts
import fp from "fastify-plugin";
import jwt from "@fastify/jwt";
import { config } from "../config.js";

export default fp(async (app) => {
  await app.register(jwt, {
    secret: config.jwtSecret,
    sign: { expiresIn: config.jwtExpiresIn },
  });

  app.decorate("authenticate", async (request: any, reply: any) => {
    try {
      await request.jwtVerify();
    } catch (err) {
      reply.code(401).send({ error: "Unauthorized" });
    }
  });
});
