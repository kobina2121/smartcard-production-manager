import { PrismaClient } from "@prisma/client";
import { RoleCode, ROLE_PERMISSIONS } from "@scpm/shared";
import { hashPassword } from "./password.js";

const shifts = [
  { code: "MORNING", name: "Morning Shift", startTime: "06:00", endTime: "14:00", crossesMidnight: false, sortOrder: 1 },
  { code: "AFTERNOON", name: "Afternoon Shift", startTime: "14:00", endTime: "20:00", crossesMidnight: false, sortOrder: 2 },
  { code: "NIGHT", name: "Night Shift", startTime: "20:00", endTime: "06:00", crossesMidnight: true, sortOrder: 3 },
];

const defectCategories = [
  { code: "CHIP", name: "Chip Defect", sortOrder: 1 },
  { code: "CARD", name: "Card Defect", sortOrder: 2 },
  { code: "MILLING", name: "Milling Defect", sortOrder: 3 },
  { code: "EMBEDDING", name: "Embedding Defect", sortOrder: 4 },
  { code: "OTHER", name: "Other", sortOrder: 5 },
];

export async function bootstrapLocalDatabase(prisma: PrismaClient) {
  const roles = [
    { code: RoleCode.ADMIN, name: "Administrator" },
    { code: RoleCode.SUPERVISOR, name: "Supervisor" },
    { code: RoleCode.OPERATOR, name: "Operator" },
  ];
  for (const role of roles) {
    await prisma.role.upsert({
      where: { code: role.code },
      create: { ...role, permissions: ROLE_PERMISSIONS[role.code] },
      update: { name: role.name, permissions: ROLE_PERMISSIONS[role.code] },
    });
  }

  for (const shift of shifts) {
    await prisma.shift.upsert({ where: { code: shift.code }, create: shift, update: shift });
  }
  for (const category of defectCategories) {
    await prisma.defectCategory.upsert({ where: { code: category.code }, create: category, update: category });
  }
  await prisma.systemSettings.upsert({ where: { id: "singleton" }, create: { id: "singleton" }, update: {} });

  const adminRole = await prisma.role.findUnique({ where: { code: RoleCode.ADMIN } });
  if (!adminRole) throw new Error("Could not initialize the Administrator role.");
  const email = process.env.SCPM_INITIAL_ADMIN_EMAIL ?? "admin@smartcard.local";
  const existingAdmin = await prisma.user.findUnique({ where: { email } });
  if (!existingAdmin) {
    const password = process.env.SCPM_INITIAL_ADMIN_PASSWORD ?? "Admin@12345";
    await prisma.user.create({
      data: {
        email,
        fullName: "System Administrator",
        passwordHash: await hashPassword(password),
        roleId: adminRole.id,
        isActive: true,
      },
    });
    console.info(`Created first administrator account: ${email}`);
  }
}
