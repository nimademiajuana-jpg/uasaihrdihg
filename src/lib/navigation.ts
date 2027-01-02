import { SLUG_BY_DEPARTMENT } from "./constants";
import { isParticipantRole, isSupervisorRole } from "./types";

/** Path checklist departemen untuk trainee/probation, atau null jika departemen belum diisi. */
export function participantChecklistPath(department: string | null | undefined): string | null {
  if (!department) return null;
  const slug = SLUG_BY_DEPARTMENT[department];
  return slug ? `/checklist/${slug}` : null;
}

/** Halaman utama (landing) berdasarkan peran pengguna. */
export function homePathForRole(role: string, department?: string | null): string {
  if (isSupervisorRole(role)) return "/reviews";
  if (isParticipantRole(role)) return participantChecklistPath(department) ?? "/dashboard";
  return "/dashboard";
}
