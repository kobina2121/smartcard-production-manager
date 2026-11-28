// apps/server/src/types/fastify.d.ts
import "fastify";
import { Permission } from "@scpm/shared";

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: any, reply: any) => Promise<void>;
    requireAuth: (request: any, reply: any) => Promise<void>;
    requirePermission: (perm: Permission) => (request: any, reply: any) => Promise<void>;
  }
  interface FastifyRequest {
    currentUser?: any;
  }
}
