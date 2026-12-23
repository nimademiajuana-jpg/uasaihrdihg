"use client";

import { Building2, CheckCircle2, Loader2, MapPin, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusPill } from "@/components/ui";
import { cn } from "@/lib/format";
import type { ItPropertySummary } from "@/lib/queries";

export function ItPropertyActions({
  property,
  selected,
}: {
  property: ItPropertySummary;
  selected: boolean;
}) {
  const router = useRouter();
  const [selecting, setSelecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function selectProperty() {
    setSelecting(true);
    setError(null);
    try {
      const response = await fetch("/api/it/select-property", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId: property.id }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; message?: string }
        | null;
      if (!response.ok || !data?.ok) {
        setError(data?.error ?? "Gagal memilih properti.");
        return;
      }
      router.push("/it/hrd-managers");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSelecting(false);
    }
  }

  const stats = [
    { label: "HRD Manager", value: property.hrdCount },
    { label: "Akun Operasional", value: property.userCount },
    { label: "Trainee", value: property.traineeCount },
    { label: "Sertifikat", value: property.certificateCount },
  ];

  return (
    <article
      className={cn(
        "card flex flex-col overflow-hidden",
        selected && "ring-2 ring-[#0F766E]/40",
        property.is_active !== 1 && "opacity-70",
      )}
    >
      <div
        className="flex items-start justify-between gap-3 px-5 py-4"
        style={{ backgroundColor: selected ? "rgba(15,118,110,0.08)" : undefined }}
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy text-white">
            <Building2 className="h-5 w-5" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold leading-snug text-navy">{property.hotel_name}</h2>
              {property.is_active === 1 ? (
                <StatusPill tone="success">Aktif</StatusPill>
              ) : (
                <StatusPill tone="neutral">Nonaktif</StatusPill>
              )}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
              <MapPin className="h-3 w-3" strokeWidth={1.8} />
              {property.code} · {property.brand}
            </p>
          </div>
        </div>
        {selected ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#0F766E] px-2.5 py-1 text-[10px] font-bold text-white">
            <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
            Terpilih
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-px bg-line/70 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white px-4 py-3.5 text-center">
            <p className="text-lg font-bold text-navy">{stat.value}</p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-auto space-y-3 px-5 py-4">
        {error ? (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-relaxed text-red-700" role="alert">
            <X className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            <span>{error}</span>
          </div>
        ) : null}

        {selected ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] leading-relaxed text-muted">
              Sedang mengelola properti ini. Ganti properti lewat kartu lain.
            </p>
            <Link href="/it/hrd-managers" className="btn-primary btn-sm shrink-0">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
              Kelola Properti
            </Link>
          </div>
        ) : (
          <button
            type="button"
            onClick={selectProperty}
            disabled={selecting || property.is_active !== 1}
            className="btn-navy btn-sm w-full"
          >
            {selecting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Memilih Properti…
              </>
            ) : (
              <>
                <Building2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                {property.is_active === 1 ? "Pilih & Kelola Properti" : "Properti Tidak Aktif"}
              </>
            )}
          </button>
        )}
      </div>
    </article>
  );
}
