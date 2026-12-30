import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/types";
import type { Department } from "@/lib/types";
import { MAX_DIVISION_LENGTH } from "@/lib/constants";
import { nowIso, run } from "@/lib/db";

function parseModuleFields(body: Record<string, unknown> | null) {
  const scope = body?.scope === "onboarding" || body?.scope === "department" ? body.scope : null;
  if (!scope) return { error: "Scope modul harus onboarding atau department." };
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  if (title.length < 3 || title.length > 140) {
    return { error: "Judul modul harus 3-140 karakter." };
  }
  const description = typeof body?.description === "string" ? body.description.trim().slice(0, 600) : "";
  const rawDept = typeof body?.department === "string" ? body.department.trim() : "";
  let department: string | null = null;
  if (scope === "department") {
    if (!DEPARTMENTS.includes(rawDept as Department)) {
      return { error: "Departemen wajib valid untuk modul department." };
    }
    department = rawDept;
  }
  const rawDivision = typeof body?.division === "string" ? body.division.trim().replace(/\s+/g, " ") : "";
  let division: string | null = null;
  if (scope === "department" && rawDivision) {
    if (rawDivision.length > MAX_DIVISION_LENGTH) {
      return { error: `Divisi maksimal ${MAX_DIVISION_LENGTH} karakter.` };
    }
    division = rawDivision;
  }
  const orderNoRaw = Number(body?.orderNo ?? 1);
  if (!Number.isInteger(orderNoRaw) || orderNoRaw < 1 || orderNoRaw > 99) {
    return { error: "Urutan harus bilangan bulat 1-99." };
  }
  return { error: null, scope, title, description, department, division, orderNo: orderNoRaw };
}

export async function POST(request: NextRequest) {
  const auth = await requireApiOps(request, ["hrd", "hrd_staff"]);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = parseModuleFields(body);
  if (parsed.error || !parsed.scope || !parsed.title) return jsonError(parsed.error ?? "Data modul tidak valid.", 400);

  const now = nowIso();
  const moduleId = (
    await run(
      `INSERT INTO modules (property_id, scope, department, division, title, description, order_no, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      actor.propertyId,
      parsed.scope,
      parsed.department ?? null,
      parsed.division ?? null,
      parsed.title,
      parsed.description ?? "",
      parsed.orderNo ?? 1,
      now,
    )
  ).lastInsertRowid;

  await logAudit({
    propertyId: actor.propertyId,
    actorId: actor.id,
    action: "module.created",
    targetType: "module",
    targetId: moduleId,
    metadata: {
      scope: parsed.scope,
      department: parsed.department,
      division: parsed.division,
      title: parsed.title,
      order_no: parsed.orderNo,
    },
  });

  return NextResponse.json({ ok: true, moduleId, message: "Modul berhasil ditambahkan." });
}
