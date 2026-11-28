// apps/server/src/lib/audit.ts
import { prisma } from "./prisma.js";
import type { AuditAction } from "@scpm/shared";

export async function writeAudit(params: {
  entityType: string;
  entityId: string;
  action: AuditAction;
  userId: string;
  before?: unknown;
  after?: unknown;
  reason?: string;
  ipAddress?: string;
}): Promise<void> {
  await prisma.auditLog.create({
    data: {
      entityType: params.entityType,
      entityId: params.entityId,
      action: params.action,
      userId: params.userId,
      before: params.before === undefined ? undefined : (params.before as object),
      after: params.after === undefined ? undefined : (params.after as object),
      reason: params.reason,
      ipAddress: params.ipAddress,
    },
  });
}
