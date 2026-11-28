// packages/shared/src/enums.ts
export const RoleCode = {
  ADMIN: "ADMIN",
  SUPERVISOR: "SUPERVISOR",
  OPERATOR: "OPERATOR",
} as const;
export type RoleCode = (typeof RoleCode)[keyof typeof RoleCode];

export const MachineStatus = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
  MAINTENANCE: "MAINTENANCE",
} as const;
export type MachineStatus = (typeof MachineStatus)[keyof typeof MachineStatus];

export const MachineCategory = {
  PRINTING_SERIALIZATION: "PRINTING_SERIALIZATION",
  MILLING_EMBEDDING: "MILLING_EMBEDDING",
} as const;
export type MachineCategory = (typeof MachineCategory)[keyof typeof MachineCategory];

export function machineCategoryLabel(category: MachineCategory | string): string {
  return category === MachineCategory.PRINTING_SERIALIZATION ? "Printing / Serialization" : "Milling & Embedding";
}

export const ShiftCode = {
  MORNING: "MORNING",
  AFTERNOON: "AFTERNOON",
  NIGHT: "NIGHT",
} as const;
export type ShiftCode = (typeof ShiftCode)[keyof typeof ShiftCode];

export const TaskStatus = {
  PENDING: "PENDING",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  ON_HOLD: "ON_HOLD",
} as const;
export type TaskStatus = (typeof TaskStatus)[keyof typeof TaskStatus];

export const TaskPriority = {
  LOW: "LOW",
  MEDIUM: "MEDIUM",
  HIGH: "HIGH",
  CRITICAL: "CRITICAL",
} as const;
export type TaskPriority = (typeof TaskPriority)[keyof typeof TaskPriority];

export const AuditAction = {
  CREATE: "CREATE",
  UPDATE: "UPDATE",
  DELETE: "DELETE",
  CORRECTION: "CORRECTION",
  LOGIN: "LOGIN",
  LOGOUT: "LOGOUT",
} as const;
export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export const BackupStatus = {
  SUCCESS: "SUCCESS",
  FAILED: "FAILED",
  IN_PROGRESS: "IN_PROGRESS",
} as const;
export type BackupStatus = (typeof BackupStatus)[keyof typeof BackupStatus];

export const DowntimeReason = {
  MECHANICAL: "MECHANICAL",
  ELECTRICAL: "ELECTRICAL",
  MATERIAL: "MATERIAL",
  SOFTWARE: "SOFTWARE",
  MAINTENANCE: "MAINTENANCE",
  OTHER: "OTHER",
} as const;
export type DowntimeReason = (typeof DowntimeReason)[keyof typeof DowntimeReason];
