// apps/server/src/routes/reports.ts
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { reportQuerySchema } from "@scpm/shared";
import { machineCategoryLabel } from "@scpm/shared";
import { Permission } from "@scpm/shared";
import {
  dailySummary,
  weeklySummary,
  monthlySummary,
  departmentSummary,
  defectSummary,
  downtimeSummary,
} from "../services/reportService.js";
import { prisma } from "../lib/prisma.js";

const routes: FastifyPluginAsync = async (app) => {
  app.get("/daily", { preHandler: app.requirePermission(Permission.REPORT_READ) as any }, async (request: any, reply) => {
    const parsed = reportQuerySchema.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const { from, machineId, machineCategory } = parsed.data;
    return dailySummary(from, machineId, machineCategory);
  });

  app.get("/weekly", { preHandler: app.requirePermission(Permission.REPORT_READ) as any }, async (request: any, reply) => {
    const parsed = reportQuerySchema.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const { from, machineId, machineCategory } = parsed.data;
    return weeklySummary(from, machineId, machineCategory);
  });

  app.get("/monthly", { preHandler: app.requirePermission(Permission.REPORT_READ) as any }, async (request: any, reply) => {
    const parsed = reportQuerySchema.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const { from, machineId, machineCategory } = parsed.data;
    return monthlySummary(from, machineId, machineCategory);
  });

  app.get("/department", { preHandler: app.requirePermission(Permission.REPORT_READ) as any }, async (request: any, reply) => {
    const parsed = reportQuerySchema.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const { from, machineCategory } = parsed.data;
    return departmentSummary(from, machineCategory);
  });

  app.get("/defects", { preHandler: app.requirePermission(Permission.DEFECT_READ) as any }, async (request: any, reply) => {
    const parsed = reportQuerySchema.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const { from, machineId, machineCategory } = parsed.data;
    const to = parsed.data.to ?? from;
    return defectSummary(from, to, machineId, machineCategory);
  });

  app.get("/downtime", { preHandler: app.requirePermission(Permission.DOWNTIME_READ) as any }, async (request: any, reply) => {
    const parsed = reportQuerySchema.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const { from, machineId, machineCategory } = parsed.data;
    const to = parsed.data.to ?? from;
    return downtimeSummary(from, to, machineId, machineCategory);
  });

  // Machine dashboard aggregate
  app.get("/machine/:id", { preHandler: app.requirePermission(Permission.MACHINE_READ) as any }, async (request: any, reply) => {
    const id = request.params.id;
    const machine = await (await import("../lib/prisma.js")).prisma.machine.findUnique({ where: { id } });
    if (!machine) return reply.code(404).send({ error: "Not found" });
    const today = new Date().toISOString().slice(0, 10);
    const daily = await dailySummary(today, id);
    const weekly = await weeklySummary(today, id);
    const monthly = await monthlySummary(today, id);
    return { machine, daily, weekly, monthly };
  });

  // Excel export (daily department summary)
  app.get("/export/excel", { preHandler: app.requirePermission(Permission.REPORT_EXPORT) as any }, async (request: any, reply) => {
    const parsed = reportQuerySchema.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const { from, machineCategory } = parsed.data;
    const summary = await departmentSummary(from, machineCategory);
    const settings = await prisma.systemSettings.findUnique({ where: { id: "singleton" } });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Daily Production");
    ws.addRow([settings?.companyName ?? "SmartCard Manufacturing"]);
    ws.addRow([settings?.departmentName ?? "Milling & Embedding Department"]);
    ws.addRow([`Daily Production Report — ${from}`]);
    ws.addRow([]);
    ws.addRow(["Category", "Subcategory", "Machine", "Good", "Bad", "Total", "Good %", "Defect %"]);
    for (const m of summary.machines) {
      ws.addRow([machineCategoryLabel(m.machineCategory), m.subcategory ?? "Unspecified", `${m.code} - ${m.name}`, m.good, m.bad, m.total, m.goodRate, m.defectRate]);
    }
    for (const group of summary.byMachineCategory) {
      ws.addRow([`${machineCategoryLabel(group.machineCategory)} TOTAL`, "", "", group.good, group.bad, group.total, group.goodRate, group.defectRate]);
    }
    for (const group of summary.bySubcategory) {
      ws.addRow([machineCategoryLabel(group.machineCategory), `${group.subcategory ?? "Unspecified"} TOTAL`, "", group.good, group.bad, group.total, group.goodRate, group.defectRate]);
    }
    ws.addRow(["ALL CATEGORIES TOTAL", "", "", summary.today.good, summary.today.bad, summary.today.total, summary.today.goodRate, summary.today.defectRate]);
    const buf = await wb.xlsx.writeBuffer();
    reply.header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    reply.header("Content-Disposition", `attachment; filename="daily-report-${from}.xlsx"`);
    return reply.send(Buffer.from(buf));
  });

  // PDF export
  app.get("/export/pdf", { preHandler: app.requirePermission(Permission.REPORT_EXPORT) as any }, async (request: any, reply) => {
    const parsed = reportQuerySchema.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const { from, machineCategory } = parsed.data;
    const summary = await departmentSummary(from, machineCategory);
    const settings = await prisma.systemSettings.findUnique({ where: { id: "singleton" } });
    const doc = new PDFDocument({ margin: 40 });
    const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c));
    const done = new Promise<Buffer>((resolve) => {
      doc.on("end", () => resolve(Buffer.concat(chunks)));
    });
    doc.fontSize(16).text(settings?.companyName ?? "SmartCard Manufacturing", { align: "center" });
    doc.fontSize(12).text(settings?.departmentName ?? "Milling & Embedding Department", { align: "center" });
    doc.moveDown();
    doc.fontSize(14).text(`Daily Production Report — ${from}`, { align: "center" });
    doc.moveDown();
    doc.fontSize(10);
    const header = ["Category", "Subcategory", "Machine", "Good", "Bad", "Total", "Good %", "Defect %"];
    doc.text(header.join("   "), { continued: false });
    doc.moveDown(0.5);
    for (const m of summary.machines) {
      doc.text(`${machineCategoryLabel(m.machineCategory)}    ${m.subcategory ?? "Unspecified"}    ${m.code} - ${m.name}    ${m.good}    ${m.bad}    ${m.total}    ${m.goodRate}%    ${m.defectRate}%`);
    }
    doc.moveDown(0.5);
    for (const group of summary.byMachineCategory) {
      doc.text(`${machineCategoryLabel(group.machineCategory)} TOTAL    ${group.good}    ${group.bad}    ${group.total}    ${group.goodRate}%    ${group.defectRate}%`);
    }
    for (const group of summary.bySubcategory) {
      doc.text(`${machineCategoryLabel(group.machineCategory)} / ${group.subcategory ?? "Unspecified"} TOTAL    ${group.good}    ${group.bad}    ${group.total}    ${group.goodRate}%    ${group.defectRate}%`);
    }
    doc.text(`ALL CATEGORIES TOTAL    ${summary.today.good}    ${summary.today.bad}    ${summary.today.total}    ${summary.today.goodRate}%    ${summary.today.defectRate}%`);
    doc.moveDown();
    doc.text(`Generated: ${new Date().toISOString()}`, { align: "right" });
    doc.end();
    const buf = await done;
    reply.header("Content-Type", "application/pdf");
    reply.header("Content-Disposition", `attachment; filename="daily-report-${from}.pdf"`);
    return reply.send(buf);
  });
};

export default routes;
