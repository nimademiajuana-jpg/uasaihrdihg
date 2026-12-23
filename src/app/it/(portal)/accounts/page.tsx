import { KeyRound, Users } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { UsersTable, type ManagedUser } from "@/components/users-table";
import { requireItWithProperty } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants";
import { getOpsUsersByProperty } from "@/lib/queries";

export const metadata: Metadata = { title: "Akun Operasional" };

export default async function ItAccountsPage() {
  const user = await requireItWithProperty();
  const rows = await getOpsUsersByProperty(user.selectedPropertyId);

  const users: ManagedUser[] = rows.map((row) => {
    const isAnchor = row.is_anchor_hrd === 1;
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
      canReset: true,
      canToggleActive: true,
      canDelete: !isAnchor,
      protectedNote: isAnchor
        ? "HRD Manager paten tidak dapat dihapus role mana pun — hanya dapat direset atau dinonaktifkan."
        : null,
    };
  });

  const activeCount = users.filter((entry) => entry.isActive).length;
  const mustChangeCount = users.filter((entry) => entry.mustChangePin).length;
  const roleCounts = Array.from(new Set(users.map((entry) => entry.role))).map((role) => ({
    role,
    count: users.filter((entry) => entry.role === role).length,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Portal IT · Properti Terpilih"
        title="Akun Operasional"
        description={`Semua akun non-IT pada ${user.selectedProperty.hotel_name}: reset PIN darurat, aktif/nonaktifkan, atau hapus akun yang belum memiliki riwayat Learning Journey.`}
        actions={
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {users.length} akun
            </span>
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {activeCount} aktif
            </span>
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {users.length - activeCount} nonaktif
            </span>
            {mustChangeCount > 0 ? (
              <span className="rounded-full bg-amber-50 px-3 py-1.5 text-amber-700 ring-1 ring-inset ring-amber-200">
                {mustChangeCount} wajib ganti PIN
              </span>
            ) : null}
          </div>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
          <Users className="h-3.5 w-3.5" strokeWidth={1.9} />
          Sebaran role
        </span>
        {roleCounts.map((entry) => (
          <span
            key={entry.role}
            className="rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-ink ring-1 ring-inset ring-line"
          >
            {ROLE_LABELS[entry.role] ?? entry.role} · {entry.count}
          </span>
        ))}
      </div>

      <UsersTable users={users} viewer="it" />

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5 text-[11px] leading-relaxed text-muted">
        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" strokeWidth={1.8} />
        <p>
          Reset PIN selalu menandai akun sebagai <span className="font-semibold text-ink">wajib ganti PIN</span> dan
          langsung mencatat audit autentikasi. Akun dengan riwayat pengisian, persetujuan, atau sertifikat harus
          dinonaktifkan alih-alih dihapus.
        </p>
      </div>
    </div>
  );
}
