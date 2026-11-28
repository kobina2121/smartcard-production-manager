// packages/shared/src/permissions.ts
import { RoleCode } from "./enums.js";

export const Permission = {
  // users
  USER_READ: "user:read",
  USER_CREATE: "user:create",
  USER_UPDATE: "user:update",
  USER_DELETE: "user:delete",
  // machines
  MACHINE_READ: "machine:read",
  MACHINE_CREATE: "machine:create",
  MACHINE_UPDATE: "machine:update",
  MACHINE_DELETE: "machine:delete",
  // production
  PRODUCTION_READ: "production:read",
  PRODUCTION_CREATE: "production:create",
  PRODUCTION_UPDATE_OWN: "production:update:own",
  PRODUCTION_UPDATE_ANY: "production:update:any",
  PRODUCTION_DELETE: "production:delete",
  // tasks
  TASK_READ: "task:read",
  TASK_CREATE: "task:create",
  TASK_UPDATE: "task:update",
  TASK_DELETE: "task:delete",
  // defects
  DEFECT_READ: "defect:read",
  DEFECT_MANAGE: "defect:manage",
  // downtime
  DOWNTIME_READ: "downtime:read",
  DOWNTIME_CREATE: "downtime:create",
  DOWNTIME_UPDATE: "downtime:update",
  // targets
  TARGET_READ: "target:read",
  TARGET_MANAGE: "target:manage",
  // reports
  REPORT_READ: "report:read",
  REPORT_EXPORT: "report:export",
  // audit
  AUDIT_READ: "audit:read",
  // settings
  SETTINGS_READ: "settings:read",
  SETTINGS_UPDATE: "settings:update",
  // backup
  BACKUP_MANAGE: "backup:manage",
} as const;
export type Permission = (typeof Permission)[keyof typeof Permission];

export const ROLE_PERMISSIONS: Record<RoleCode, Permission[]> = {
  [RoleCode.ADMIN]: Object.values(Permission) as Permission[],
  [RoleCode.SUPERVISOR]: [
    Permission.USER_READ,
    Permission.MACHINE_READ,
    Permission.MACHINE_UPDATE,
    Permission.PRODUCTION_READ,
    Permission.PRODUCTION_CREATE,
    Permission.PRODUCTION_UPDATE_OWN,
    Permission.PRODUCTION_UPDATE_ANY,
    Permission.TASK_READ,
    Permission.TASK_CREATE,
    Permission.TASK_UPDATE,
    Permission.TASK_DELETE,
    Permission.DEFECT_READ,
    Permission.DEFECT_MANAGE,
    Permission.DOWNTIME_READ,
    Permission.DOWNTIME_CREATE,
    Permission.DOWNTIME_UPDATE,
    Permission.TARGET_READ,
    Permission.TARGET_MANAGE,
    Permission.REPORT_READ,
    Permission.REPORT_EXPORT,
    Permission.AUDIT_READ,
    Permission.SETTINGS_READ,
    Permission.BACKUP_MANAGE,
  ],
  [RoleCode.OPERATOR]: [
    Permission.MACHINE_READ,
    Permission.PRODUCTION_READ,
    Permission.PRODUCTION_CREATE,
    Permission.PRODUCTION_UPDATE_OWN,
    Permission.TASK_READ,
    Permission.DEFECT_READ,
    Permission.DOWNTIME_READ,
    Permission.DOWNTIME_CREATE,
    Permission.TARGET_READ,
    Permission.REPORT_READ,
  ],
};

export function hasPermission(role: RoleCode, perm: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(perm) ?? false;
}
