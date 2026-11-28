// apps/server/prisma/seed.ts
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password.js";
import { RoleCode, Permission } from "@scpm/shared";

const prisma = new PrismaClient();

async function main() {
  // Roles
  const roleDefs = [
    { code: "ADMIN" as const, name: "Administrator", permissions: Object.values(Permission) },
    {
      code: "SUPERVISOR" as const,
      name: "Supervisor",
      permissions: [
        "user:read", "machine:read", "machine:update", "production:read", "production:create",
        "production:update:own", "production:update:any", "task:read", "task:create", "task:update",
        "task:delete", "defect:read", "defect:manage", "downtime:read", "downtime:create",
        "downtime:update", "target:read", "target:manage", "report:read", "report:export",
        "audit:read", "settings:read", "backup:manage",
      ],
    },
    {
      code: "OPERATOR" as const,
      name: "Operator",
      permissions: [
        "machine:read", "production:read", "production:create", "production:update:own",
        "task:read", "defect:read", "downtime:read", "downtime:create", "target:read", "report:read",
      ],
    },
  ];
  for (const r of roleDefs) {
    await prisma.role.upsert({
      where: { code: r.code },
      create: { code: r.code, name: r.name, permissions: r.permissions },
      update: { name: r.name, permissions: r.permissions },
    });
  }

  // Shifts
  const shifts = [
    { code: "MORNING", name: "Morning Shift", startTime: "06:00", endTime: "14:00", crossesMidnight: false, sortOrder: 1 },
    { code: "AFTERNOON", name: "Afternoon Shift", startTime: "14:00", endTime: "20:00", crossesMidnight: false, sortOrder: 2 },
    { code: "NIGHT", name: "Night Shift", startTime: "20:00", endTime: "06:00", crossesMidnight: true, sortOrder: 3 },
  ];
  for (const s of shifts) {
    await prisma.shift.upsert({
      where: { code: s.code },
      create: s,
      update: { name: s.name, startTime: s.startTime, endTime: s.endTime, crossesMidnight: s.crossesMidnight, sortOrder: s.sortOrder },
    });
  }

  // Defect categories
  const cats = [
    { code: "CHIP", name: "Chip Defect", sortOrder: 1 },
    { code: "CARD", name: "Card Defect", sortOrder: 2 },
    { code: "MILLING", name: "Milling Defect", sortOrder: 3 },
    { code: "EMBEDDING", name: "Embedding Defect", sortOrder: 4 },
    { code: "OTHER", name: "Other", sortOrder: 5 },
  ];
  for (const c of cats) {
    await prisma.defectCategory.upsert({
      where: { code: c.code },
      create: c,
      update: { name: c.name, sortOrder: c.sortOrder },
    });
  }

  // System settings
  await prisma.systemSettings.upsert({
    where: { id: "singleton" },
    create: { id: "singleton" },
    update: {},
  });

  // Admin user
  const adminRole = await prisma.role.findUnique({ where: { code: "ADMIN" } });
  if (adminRole) {
    const existing = await prisma.user.findUnique({ where: { email: "admin@smartcard.local" } });
    if (!existing) {
      await prisma.user.create({
        data: {
          email: "admin@smartcard.local",
          fullName: "System Administrator",
          passwordHash: await hashPassword("Admin@12345"),
          roleId: adminRole.id,
          isActive: true,
        },
      });
      console.log("Created admin user: admin@smartcard.local / Admin@12345");
    }
  }

  // Sample machines
  for (let i = 1; i <= 3; i++) {
    await prisma.machine.upsert({
      where: { code: `M-0${i}` },
      create: { code: `M-0${i}`, name: `Milling Machine ${i}`, machineCategory: "MILLING_EMBEDDING", subcategory: "Milling", status: "ACTIVE" },
      update: { machineCategory: "MILLING_EMBEDDING", subcategory: "Milling" },
    });
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
