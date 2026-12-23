import { Info, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { ItPropertyActions } from "@/components/it-property-actions";
import { PageHeader, StatusPill } from "@/components/ui";
import { requireItPage } from "@/lib/auth";
import { getItPropertySummaries } from "@/lib/queries";

export const metadata: Metadata = { title: "Properti IHG" };

export default async function ItHotelsPage() {
  const user = await requireItPage();
  const properties = await getItPropertySummaries();

  return (
    <div>
      <PageHeader
        eyebrow="Portal IT · Langkah 1"
        title="Properti IHG"
        description="Pilih satu properti untuk mengelola HRD Manager paten, kredensial akun operasional, dan meninjau audit autentikasi. Aksi selalu terbatas pada properti yang sedang dipilih."
        actions={
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-white px-3 py-1.5 text-navy ring-1 ring-inset ring-line">
              {properties.length} properti terdaftar
            </span>
            {user.selectedProperty ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1.5 text-[#0F766E] ring-1 ring-inset ring-[#0F766E]/20">
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
                {user.selectedProperty.code} aktif
              </span>
            ) : (
              <StatusPill tone="warning">Belum ada properti dipilih</StatusPill>
            )}
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        {properties.map((property) => (
          <ItPropertyActions
            key={property.id}
            property={property}
            selected={user.selectedPropertyId === property.id}
          />
        ))}
      </div>

      <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5 text-[11px] leading-relaxed text-muted">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" strokeWidth={1.8} />
        <p>
          Portal IT terisolasi dari alur Learning Journey: akun ini tidak dapat membuka dashboard, checklist, review,
          evaluasi, maupun halaman sertifikat. Gunakan menu <span className="font-semibold text-ink">Audit &amp; Auth</span>{" "}
          untuk memantau percobaan login, reset PIN, dan perubahan master data.
        </p>
      </div>
    </div>
  );
}
