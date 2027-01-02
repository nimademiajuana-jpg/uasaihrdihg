import type { NextRequest } from "next/server";
import { requireApiOps } from "@/lib/auth";
import { ACTION_LABELS } from "@/lib/constants";
import { getAuditLogs } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";
import { getPropertyStats } from "@/lib/queries";
import { HRD_ROLES } from "@/lib/types";

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvCell).join(","), ...rows.map((row) => row.map(csvCell).join(","))];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

function csvResponse(csv: string, filename: string): Response {
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("type") ?? "recap";

  const opsAuth = await requireApiOps(request, HRD_ROLES);
  if (!opsAuth.ok) return opsAuth.response;
  const propertyId = opsAuth.user.propertyId;
  const propertyCode = opsAuth.user.property.code;

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");

  if (type === "audit") {
    const logs = await getAuditLogs({ propertyId, limit: 2000 });
    const csv = toCsv(
      ["Waktu (UTC ISO)", "Aktor", "Role", "Aksi", "Label Aksi", "Tipe Target", "ID Target", "Metadata JSON"],
      logs.map((log) => [
        log.created_at,
        log.actor_name ?? "(sistem / tidak dikenal)",
        log.actor_role ?? "—",
        log.action,
        ACTION_LABELS[log.action] ?? log.action,
        log.target_type ?? "—",
        log.target_id ?? "",
        log.metadata_json,
      ]),
    );
    return csvResponse(csv, `audit-${propertyCode}-${stamp}.csv`);
  }

  if (type === "recap") {
    const stats = await getPropertyStats(propertyId);
    const csv = toCsv(
      [
        "Username",
        "Nama Trainee",
        "Departemen",
        "Cohort",
        "Terisi",
        "Disetujui",
        "Total Item",
        "Status Permintaan Kelulusan",
        "Tanggal Permintaan",
        "Parsial",
        "Penguasaan (%)",
        "Persetujuan HRD",
        "Tanda Tangan Akhir",
        "Tanggal Tanda Tangan",
        "Sertifikat",
      ],
      stats.trainees.map((t) => [
        t.username,
        t.fullName,
        t.department,
        t.cohort ?? "",
        t.filled,
        t.approved,
        t.total,
        t.confirmationAt ? "Diajukan" : "Belum ada permintaan",
        t.confirmationAt ? formatDateTime(t.confirmationAt) : "",
        t.confirmationAt ? (t.confirmationIsPartial ? "Ya" : "Tidak") : "",
        t.aiScore ?? "",
        t.hrdVerifiedAt ? "Disetujui HRD" : "Belum disetujui",
        t.gmApprovedAt ? "Sudah ditandatangani" : "Belum ditandatangani",
        t.gmApprovedAt ? formatDateTime(t.gmApprovedAt) : "",
        t.certificateId ? `Lihat sertifikat #${t.certificateId}` : "",
      ]),
    );
    return csvResponse(csv, `rekap-learning-journey-${propertyCode}-${stamp}.csv`);
  }

  return Response.json({ ok: false, error: "Tipe ekspor tidak dikenal." }, { status: 400 });
}
