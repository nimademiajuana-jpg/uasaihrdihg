import type { Metadata } from "next";
import { HrUserForm } from "@/components/hr-user-form";
import { PageHeader } from "@/components/ui";
import { UsersTable, type ManagedUser } from "@/components/users-table";
import { requireOpsPage } from "@/lib/auth";
import { getOpsUsersByProperty } from "@/lib/queries";

export const metadata: Metadata = { title: "Akun Operasional" };

export default async function HrUsersPage() {
  const user = await requireOpsPage(["hrd"]);
  const rows = await getOpsUsersByProperty(user.propertyId);

  const users: ManagedUser[] = rows.map((row) => {
    const isAnchor = row.is_anchor_hrd === 1;
    const isSelf = row.id === user.id;
    const protectedNote = isAnchor
      ? "HRD Manager paten dilindungi — hanya Portal IT yang dapat mereset kredensial atau menonaktifkannya."
      : isSelf
        ? "Akun Anda sendiri — gunakan halaman Pengaturan PIN untuk mengganti PIN."
        : null;
    const manageable = !isAnchor && !isSelf;
    return {
      id: row.id,
      fullName: row.full_name,
      username: row.username,
      email: row.email,
      role: row.role,
      department: row.department,
      cohort: row.cohort,
      isAnchorHrd: isAnchor,
      isActive: row.is_active === 1,
      mustChangePin: row.must_change_pin === 1,
      canReset: manageable,
      canToggleActive: manageable,
      canDelete: manageable,
      protectedNote,
    };
  });

  const activeCount = users.filter((entry) => entry.isActive).length;
  const lockedCount = users.filter((entry) => entry.mustChangePin).length;

  return (
    <div>
      <PageHeader
        eyebrow="Manajemen Akun"
        title="Akun Operasional"
        description={`Kelola akun staf operasional di ${user.property.hotel_name}: reset PIN darurat, aktif/nonaktifkan, atau hapus akun yang belum memiliki riwayat. Akun HRD Manager paten hanya dapat dikelola melalui Portal IT.`}
        actions={
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {activeCount} aktif
            </span>
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {users.length - activeCount} nonaktif
            </span>
            {lockedCount > 0 ? (
              <span className="rounded-full bg-amber-50 px-3 py-1.5 text-amber-700 ring-1 ring-inset ring-amber-200">
                {lockedCount} wajib ganti PIN
              </span>
            ) : null}
          </div>
        }
      />

      <HrUserForm />
      <UsersTable users={users} viewer="hrd" />
    </div>
  );
}
