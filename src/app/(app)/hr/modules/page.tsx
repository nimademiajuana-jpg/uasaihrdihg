import type { Metadata } from "next";
import { ModulesManager } from "@/components/modules-manager";
import { PageHeader } from "@/components/ui";
import { requireOpsPage } from "@/lib/auth";
import { getModulesByProperty } from "@/lib/queries";
import { LEADERSHIP_ROLES, isHrdRole } from "@/lib/types";

export const metadata: Metadata = { title: "Master Modul" };

export default async function HrModulesPage() {
  const user = await requireOpsPage(LEADERSHIP_ROLES);
  const modules = await getModulesByProperty(user.propertyId);
  const canEdit = isHrdRole(user.role);
  const onboarding = modules.filter((mod) => mod.scope === "onboarding");
  const departments = new Set(
    modules.filter((mod) => mod.scope === "department").map((mod) => mod.department ?? "—"),
  );

  return (
    <div>
      <PageHeader
        eyebrow="Konten Learning Journey"
        title={canEdit ? "Master Modul" : "Master Modul (Hanya Baca)"}
        description={`Kelola struktur checklist Learning Journey di ${user.property.hotel_name}: modul onboarding umum untuk seluruh trainee dan modul kompetensi untuk 8 departemen, lengkap dengan pengelompokan divisi/bagian.`}
        actions={
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {modules.length} modul
            </span>
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {onboarding.length} onboarding umum
            </span>
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {departments.size} departemen
            </span>
          </div>
        }
      />
      <ModulesManager modules={modules} canEdit={canEdit} />
    </div>
  );
}
