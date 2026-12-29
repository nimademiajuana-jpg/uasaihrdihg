import type { ManagedUser, OpsUserWithActivity } from "./types";

export function toManagedUsers(
  rows: OpsUserWithActivity[],
  currentUserId: number,
): ManagedUser[] {
  return rows.map((row) => {
    const isAnchor = row.is_anchor_hrd === 1;
    const isSelf = row.id === currentUserId;
    const protectedNote = isSelf
      ? "Akun Anda sendiri — gunakan halaman Pengaturan PIN untuk mengganti PIN."
      : isAnchor
        ? "HRD Manager paten tidak dapat dihapus. PIN dapat direset atau akun dinonaktifkan oleh HRD lain di properti yang sama."
        : null;
    return {
      id: row.id,
      fullName: row.full_name,
      username: row.username,
      email: row.email,
      role: row.role,
      department: row.department,
      cohort: row.cohort,
      photoUrl: row.photo_url,
      isAnchorHrd: isAnchor,
      isActive: row.is_active === 1,
      mustChangePin: row.must_change_pin === 1,
      lastActiveAt: row.last_active_at,
      canReset: !isSelf,
      canToggleActive: !isSelf,
      canDelete: !isAnchor && !isSelf,
      protectedNote,
    };
  });
}
