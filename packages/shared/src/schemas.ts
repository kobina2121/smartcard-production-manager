// packages/shared/src/schemas.ts
import { z } from "zod";
import {
  RoleCode,
  MachineStatus,
  MachineCategory,
  ShiftCode,
  TaskStatus,
  TaskPriority,
  DowntimeReason,
} from "./enums.js";

// ---- Common ----
export const uuidSchema = z.string().uuid();
export const nonNegInt = z.number().int().min(0);
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
export const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Expected HH:mm");

// ---- Auth ----
export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(8),
  newPassword: z.string().min(8).max(128),
});

// ---- User ----
export const userCreateSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(1).max(120),
  password: z.string().min(8).max(128),
  roleCode: z.enum([RoleCode.ADMIN, RoleCode.SUPERVISOR, RoleCode.OPERATOR]),
  isActive: z.boolean().default(true),
});
export type UserCreateInput = z.infer<typeof userCreateSchema>;

export const userUpdateSchema = z.object({
  fullName: z.string().min(1).max(120).optional(),
  roleCode: z.enum([RoleCode.ADMIN, RoleCode.SUPERVISOR, RoleCode.OPERATOR]).optional(),
  isActive: z.boolean().optional(),
});

// ---- Machine ----
export const machineCreateSchema = z.object({
  code: z.string().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/, "Code must be alphanumeric"),
  name: z.string().min(1).max(120),
  machineCategory: z.enum([MachineCategory.PRINTING_SERIALIZATION, MachineCategory.MILLING_EMBEDDING]).default(MachineCategory.MILLING_EMBEDDING),
  subcategory: z.string().trim().min(1).max(100),
  description: z.string().max(500).optional(),
  status: z.enum([MachineStatus.ACTIVE, MachineStatus.INACTIVE, MachineStatus.MAINTENANCE]).default(MachineStatus.ACTIVE),
  assignedOperatorId: uuidSchema.nullable().optional(),
});
export type MachineCreateInput = z.infer<typeof machineCreateSchema>;

export const machineUpdateSchema = machineCreateSchema.partial();

// ---- Shift ----
export const shiftUpdateSchema = z.object({
  name: z.string().min(1).max(60).optional(),
  startTime: hhmm.optional(),
  endTime: hhmm.optional(),
  isActive: z.boolean().optional(),
});
// Crosses-midnight derived server-side from start/end.

// ---- Production entry ----
export const productionEntrySchema = z
  .object({
    machineId: uuidSchema,
    shiftId: uuidSchema,
    productionDate: isoDate,
    goodQty: nonNegInt,
    badQty: nonNegInt,
    notes: z.string().max(1000).optional(),
    defects: z
      .array(
        z.object({
          defectCategoryId: uuidSchema,
          quantity: nonNegInt,
          notes: z.string().max(500).optional(),
        }),
      )
      .optional(),
  })
  .refine((d) => d.goodQty + d.badQty > 0, {
    message: "At least one card must be recorded",
    path: ["goodQty"],
  });
export type ProductionEntryInput = z.infer<typeof productionEntrySchema>;

export const productionUpdateSchema = z.object({
  machineId: uuidSchema.optional(),
  shiftId: uuidSchema.optional(),
  productionDate: isoDate.optional(),
  goodQty: nonNegInt.optional(),
  badQty: nonNegInt.optional(),
  notes: z.string().max(1000).optional(),
  defects: z
    .array(
      z.object({
        defectCategoryId: uuidSchema,
        quantity: nonNegInt,
        notes: z.string().max(500).optional(),
      }),
    )
    .optional(),
  reason: z.string().min(3).max(500),
});

// ---- Defect category ----
export const defectCategoryCreateSchema = z.object({
  code: z.string().min(1).max(40),
  name: z.string().min(1).max(80),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});
export const defectCategoryUpdateSchema = defectCategoryCreateSchema.partial();

// ---- Task ----
export const taskCreateSchema = z.object({
  machineId: uuidSchema,
  title: z.string().min(1).max(120),
  description: z.string().max(1000).optional(),
  assignedOperatorId: uuidSchema.nullable().optional(),
  productionDate: isoDate,
  shiftId: uuidSchema,
  targetQty: nonNegInt,
  priority: z.enum([TaskPriority.LOW, TaskPriority.MEDIUM, TaskPriority.HIGH, TaskPriority.CRITICAL]).default(TaskPriority.MEDIUM),
  deadline: z.string().datetime().optional(),
});
export type TaskCreateInput = z.infer<typeof taskCreateSchema>;

export const taskUpdateSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  description: z.string().max(1000).optional(),
  assignedOperatorId: uuidSchema.nullable().optional(),
  targetQty: nonNegInt.optional(),
  priority: z.enum([TaskPriority.LOW, TaskPriority.MEDIUM, TaskPriority.HIGH, TaskPriority.CRITICAL]).optional(),
  deadline: z.string().datetime().nullable().optional(),
  status: z.enum([TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED, TaskStatus.ON_HOLD]).optional(),
});

// ---- Downtime ----
export const downtimeCreateSchema = z
  .object({
    machineId: uuidSchema,
    productionDate: isoDate,
    shiftId: uuidSchema,
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
    reason: z.enum([
      DowntimeReason.MECHANICAL,
      DowntimeReason.ELECTRICAL,
      DowntimeReason.MATERIAL,
      DowntimeReason.SOFTWARE,
      DowntimeReason.MAINTENANCE,
      DowntimeReason.OTHER,
    ]),
    notes: z.string().max(1000).optional(),
  })
  .refine((d) => new Date(d.endTime) > new Date(d.startTime), {
    message: "End time must be after start time",
    path: ["endTime"],
  });
export type DowntimeCreateInput = z.infer<typeof downtimeCreateSchema>;

// ---- Targets ----
export const targetCreateSchema = z.object({
  machineId: uuidSchema,
  shiftId: uuidSchema.nullable().optional(),
  productionDate: isoDate.nullable().optional(),
  targetQty: nonNegInt,
  effectiveFrom: isoDate.optional(),
  effectiveTo: isoDate.nullable().optional(),
});

// ---- Settings ----
export const settingsUpdateSchema = z.object({
  companyName: z.string().min(1).max(120).optional(),
  departmentName: z.string().min(1).max(120).optional(),
  timezone: z.string().min(1).max(60).optional(),
  backupPath: z.string().max(500).optional(),
  autoBackupEnabled: z.boolean().optional(),
  autoBackupIntervalHours: z.number().int().min(1).max(168).optional(),
});

// ---- Reports query ----
export const reportQuerySchema = z.object({
  from: isoDate,
  to: isoDate.optional(),
  machineId: uuidSchema.optional(),
  machineCategory: z.enum([MachineCategory.PRINTING_SERIALIZATION, MachineCategory.MILLING_EMBEDDING]).optional(),
  shiftId: uuidSchema.optional(),
});

// ---- Pagination ----
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});
