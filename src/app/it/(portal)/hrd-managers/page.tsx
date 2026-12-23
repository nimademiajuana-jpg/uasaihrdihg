import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { ItHrdForm } from "@/components/it-hrd-form";
import { PageHeader, StatusPill } from "@/components/ui";
import { UsersTable, type ManagedUser } from "@/components/users-table";
import { requireItWithProperty } from "@/lib/auth";
import { getOpsUsersByProperty } from "@/lib/queries";

export const metadata: Metadata = { title: "HRD Manager" };

export default async function ItHrdManagersPage() {
  const user = await requireItWithProperty();
  const rows = (await getOpsUsersByProperty(user.selectedPropertyId)).filter((row) => row.role === "hrd");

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
        ? "HRD Manager paten tidak dapat dihapus role mana pun — hanya dapat direset atau dinonaktifkan lewat Portal IT."
        : null,
    };
  });

  const anchor = users.find((entry) => entry.isAnchorHrd);
  const activeCount = users.filter((entry) => entry.isActive).length;

  return (
    <div>
      <PageHeader
        eyebrow="Portal IT · Properti Terpilih"
        title="HRD Manager"
        description={`Kelola akun HRD Manager untuk ${user.selectedProperty.hotel_name}. HRD paten adalah akun admin utama properti yang tidak dapat dihapus oleh role mana pun.`}
        actions={
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {users.length} HRD Manager
            </span>
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {activeCount} aktif
            </span>
            {anchor ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1.5 text-[#0F766E] ring-1 ring-inset ring-[#0F766E]/20">
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
                HRD paten: {anchor.fullName}
              </span>
            ) : (
              <StatusPill tone="warning">Belum ada HRD paten</StatusPill>
            )}
          </div>
        }
      />

      <ItHrdForm />
      <UsersTable users={users} viewer="it" />
    </div>
  );
}
