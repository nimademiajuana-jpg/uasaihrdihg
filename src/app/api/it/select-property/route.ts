import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { jsonError, requireApiIt, setItSessionCookie } from "@/lib/auth";
import { get } from "@/lib/db";
import type { Property, UserRow } from "@/lib/types";

export async function POST(request: NextRequest) {
  const auth = await requireApiIt(request);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as { propertyId?: unknown } | null;
  const propertyId = Number(body?.propertyId);
  if (!Number.isInteger(propertyId) || propertyId <= 0) {
    return jsonError("Properti tidak valid.", 400);
  }

  const property = await get<Property>("SELECT * FROM properties WHERE id = ?", propertyId);
  if (!property) return jsonError("Properti tidak ditemukan.", 404);
  if (property.is_active !== 1) return jsonError("Properti sedang tidak aktif.", 400);

  const itRow = await get<UserRow>("SELECT * FROM users WHERE id = ? AND role = 'it'", auth.user.id);
  if (!itRow || !itRow.email) return jsonError("Akun IT tidak ditemukan.", 404);

  await setItSessionCookie(itRow, property.id);
  await logAudit({
    propertyId: property.id,
    actorId: auth.user.id,
    action: "it.property_selected",
    targetType: "property",
    targetId: property.id,
    metadata: { property_code: property.code, hotel_name: property.hotel_name },
  });

  return NextResponse.json({
    ok: true,
    property: { id: property.id, hotelName: property.hotel_name, code: property.code },
  });
}
