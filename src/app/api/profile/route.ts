import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiOps } from "@/lib/auth";
import { nowIso, run } from "@/lib/db";
import { PARTICIPANT_ROLES } from "@/lib/types";

// Trainee hanya boleh mengubah foto profil. Data lain (gender, alamat, tanggal) dikelola HRD/seed.
const PHOTO_DATA_URL_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_PHOTO_LENGTH = 1_500_000; // ~1.1 MB biner; klien sudah mengompres ke 512px JPEG

export async function PATCH(request: NextRequest) {
  const auth = await requireApiOps(request, PARTICIPANT_ROLES);
  if (!auth.ok) return auth.response;
  const actor = auth.user;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || !("photo" in body)) {
    return jsonError("Data foto profil tidak valid.", 400);
  }

  let photo: string | null = null;
  if (body.photo !== null) {
    if (typeof body.photo !== "string") {
      return jsonError("Format foto profil tidak valid.", 400);
    }
    const candidate = body.photo.trim();
    if (candidate.length === 0) {
      photo = null;
    } else if (candidate.length > MAX_PHOTO_LENGTH) {
      return jsonError("Ukuran foto terlalu besar. Maksimal sekitar 1 MB.", 400);
    } else if (!PHOTO_DATA_URL_RE.test(candidate)) {
      return jsonError("Format foto harus JPG, PNG, atau WEBP.", 400);
    } else {
      photo = candidate;
    }
  }

  await run(
    `UPDATE users SET photo_url = ?, updated_at = ? WHERE id = ? AND role IN ('trainee','probation')`,
    photo,
    nowIso(),
    actor.id,
  );

  await logAudit({
    propertyId: actor.propertyId,
    actorId: actor.id,
    action: photo ? "profile.photo_updated" : "profile.photo_removed",
    targetType: "user",
    targetId: actor.id,
    metadata: { username: actor.username, role: actor.role },
  });

  return NextResponse.json({ ok: true, photoUrl: photo });
}
