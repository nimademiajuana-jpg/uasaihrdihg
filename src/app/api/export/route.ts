import type { NextRequest } from "next/server";
import { requireApiIt, requireApiOps } from "@/lib/auth";
import { ACTION_LABELS, DECISION_LABELS } from "@/lib/constants";
import { getAuditLogs } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";
import { getPropertyStats } from "@/lib/queries";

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

  // Portal IT hanya boleh mengekspor audit properti terpilih, bukan data Learning Journey.
  const itAuth = await requireApiIt(request);
  let propertyId: number;
  let propertyCode: string;
  let viewer: "it" | "ops";

  if (itAuth.ok) {
    if (!itAuth.user.selectedPropertyId || !itAuth.user.selectedProperty) {
      return Response.json({ ok: false, error: "Pilih properti terlebih dahulu." }, { status: 400 });
    }
    if (type !== "audit") {
      return Response.json(
        { ok: false, error: "Portal IT tidak memiliki akses ke rekap Learning Journey." },
        { status: 403 },
      );
    }
    propertyId = itAuth.user.selectedPropertyId;
    propertyCode = itAuth.user.selectedProperty.code;
    viewer = "it";
  } else {
    const opsAuth = await requireApiOps(request, ["hrd", "gm"]);
    if (!opsAuth.ok) return opsAuth.response;
    propertyId = opsAuth.user.propertyId;
    propertyCode = opsAuth.user.property.code;
    viewer = "ops";
  }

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
    if (viewer === "it") {
      return Response.json({ ok: false, error: "Akses ditolak." }, { status: 403 });
    }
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
        "Status Konfirmasi",
        "Tanggal Konfirmasi",
        "Parsial",
        "Readiness Score",
        "Rekomendasi AI",
        "Verifikasi HRD",
        "Keputusan Final",
        "Tanggal Final",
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
        t.confirmationAt ? "Terkonfirmasi" : "Belum dikonfirmasi",
        t.confirmationAt ? formatDateTime(t.confirmationAt) : "",
        t.confirmationAt ? (t.confirmationIsPartial ? "Ya" : "Tidak") : "",
        t.aiScore ?? "",
        t.aiAction ?? "",
        t.hrdVerifiedAt ? "Terverifikasi" : "Belum",
        t.decision ? DECISION_LABELS[t.decision] : "Belum ada",
        t.gmApprovedAt ? formatDateTime(t.gmApprovedAt) : "",
        t.certificateId ? `Lihat sertifikat #${t.certificateId}` : "",
      ]),
    );
    return csvResponse(csv, `rekap-learning-journey-${propertyCode}-${stamp}.csv`);
  }

  return Response.json({ ok: false, error: "Tipe ekspor tidak dikenal." }, { status: 400 });
}
