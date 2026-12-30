import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/types";
import type { Department, ModuleRow } from "@/lib/types";
import { MAX_DIVISION_LENGTH } from "@/lib/constants";
import { get, run } from "@/lib/db";

function parseModuleFields(body: Record<string, unknown> | null) {
  const scope = body?.scope === "onboarding" || body?.scope === "department" ? body.scope : null;
  if (!scope) return { error: "Scope modul harus onboarding atau department." };
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  if (title.length < 3 || title.length > 140) return { error: "Judul modul harus 3-140 karakter." };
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

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiOps(request, ["hrd", "hrd_staff"]);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const { id: idParam } = await context.params;
  const moduleId = Number(idParam);
  if (!Number.isInteger(moduleId) || moduleId <= 0) return jsonError("Modul tidak valid.", 400);

  const moduleRow = await get<ModuleRow>(
    "SELECT * FROM modules WHERE id = ? AND property_id = ?",
    moduleId,
    actor.propertyId,
  );
  if (!moduleRow) return jsonError("Modul tidak ditemukan pada properti Anda.", 404);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const action = typeof body?.action === "string" ? body.action : "";

  if (action === "update") {
    const parsed = parseModuleFields(body);
    if (parsed.error || !parsed.scope || !parsed.title) return jsonError(parsed.error ?? "Data modul tidak valid.", 400);
    await run(
      `UPDATE modules
       SET scope = ?, department = ?, division = ?, title = ?, description = ?, order_no = ?
       WHERE id = ?`,
      parsed.scope,
      parsed.department ?? null,
      parsed.division ?? null,
      parsed.title,
      parsed.description ?? "",
      parsed.orderNo ?? 1,
      moduleRow.id,
    );
    await logAudit({
      propertyId: actor.propertyId,
      actorId: actor.id,
      action: "module.updated",
      targetType: "module",
      targetId: moduleRow.id,
      metadata: {
        title: parsed.title,
        scope: parsed.scope,
        department: parsed.department,
        division: parsed.division,
        order_no: parsed.orderNo,
      },
    });
    return NextResponse.json({ ok: true, message: "Modul berhasil diperbarui." });
  }

  if (action === "set_active") {
    if (typeof body?.isActive !== "boolean") return jsonError("Status aktif tidak valid.", 400);
    await run("UPDATE modules SET is_active = ? WHERE id = ?", body.isActive ? 1 : 0, moduleRow.id);
    await logAudit({
      propertyId: actor.propertyId,
      actorId: actor.id,
      action: body.isActive ? "module.activated" : "module.deactivated",
      targetType: "module",
      targetId: moduleRow.id,
      metadata: { title: moduleRow.title, scope: moduleRow.scope, department: moduleRow.department },
    });
    return NextResponse.json({ ok: true, message: body.isActive ? "Modul diaktifkan." : "Modul dinonaktifkan." });
  }

  if (action === "delete") {
    const used = await get<{ c: number }>(
      "SELECT COUNT(*) AS c FROM submissions WHERE module_id = ?",
      moduleRow.id,
    );
    if (Number(used?.c ?? 0) > 0) {
      return jsonError(
        "Modul sudah memiliki riwayat pengisian trainee sehingga tidak dapat dihapus. Nonaktifkan modul untuk menyembunyikannya dari checklist baru.",
        409,
      );
    }
    await run("DELETE FROM modules WHERE id = ?", moduleRow.id);
    await logAudit({
      propertyId: actor.propertyId,
      actorId: actor.id,
      action: "module.deleted",
      targetType: "module",
      targetId: moduleRow.id,
      metadata: { title: moduleRow.title, scope: moduleRow.scope, department: moduleRow.department },
    });
    return NextResponse.json({ ok: true, message: "Modul dihapus." });
  }

  return jsonError("Aksi tidak dikenal.", 400);
}
