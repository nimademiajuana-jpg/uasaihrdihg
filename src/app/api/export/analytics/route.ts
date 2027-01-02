import type { NextRequest } from "next/server";
import { requireApiOps } from "@/lib/auth";
import { HRD_ROLES } from "@/lib/types";
import {
  buildAnalyticsPdf,
  buildAnalyticsXlsx,
  type ReportPayload,
  type ReportRow,
} from "@/lib/report-export";

function cleanString(value: unknown, max = 500): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function cleanRow(value: unknown): ReportRow {
  const row = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    group: cleanString(row.group, 160),
    subgroup: cleanString(row.subgroup, 160),
    name: cleanString(row.name, 200),
    username: cleanString(row.username, 80),
    email: cleanString(row.email, 200),
    role: cleanString(row.role, 80),
    department: cleanString(row.department, 80),
    cohort: cleanString(row.cohort, 80),
    accountStatus: cleanString(row.accountStatus, 40),
    learningStatus: cleanString(row.learningStatus, 160),
    lastActive: cleanString(row.lastActive, 80),
    trainingStart: cleanString(row.trainingStart, 40),
    trainingEnd: cleanString(row.trainingEnd, 40),
    duration: cleanString(row.duration, 80),
    progress: cleanString(row.progress, 120),
    aiScore: cleanString(row.aiScore, 20),
    aiSummary: cleanString(row.aiSummary, 2000),
  };
}

export async function POST(request: NextRequest) {
  const auth = await requireApiOps(request, HRD_ROLES);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return Response.json({ ok: false, error: "Data ekspor tidak valid." }, { status: 400 });
  }

  const format = body.format === "xlsx" ? "xlsx" : body.format === "pdf" ? "pdf" : null;
  if (!format) {
    return Response.json({ ok: false, error: "Format ekspor harus PDF atau Excel." }, { status: 400 });
  }

  const rawRows = Array.isArray(body.rows) ? body.rows.slice(0, 2000) : [];
  const payload: ReportPayload = {
    propertyName: auth.user.property.hotel_name,
    generatedAt: new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(new Date()) + " WIB",
    filterSummary: cleanString(body.filterSummary, 400) || "Semua data",
    groupSummary: cleanString(body.groupSummary, 400) || "Sesuai pengelompokan",
    rows: rawRows.map(cleanRow),
  };

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const baseName = `ruang-tinjauan-${auth.user.property.code}-${stamp}`;

  if (format === "xlsx") {
    const bytes = buildAnalyticsXlsx(payload);
    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${baseName}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const bytes = buildAnalyticsPdf(payload);
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${baseName}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
