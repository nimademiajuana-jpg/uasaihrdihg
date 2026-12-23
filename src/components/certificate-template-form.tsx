"use client";

import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  Palette,
  Save,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useExitGuard } from "@/components/exit-guard";
import { PROPERTY_ACCENTS } from "@/lib/constants";
import { cn, initials } from "@/lib/format";
import type { CertificateTemplate } from "@/lib/types";

interface FormState {
  hotelName: string;
  logoUrl: string;
  accentColor: string;
  signatoryHrName: string;
  signatoryGmName: string;
  certificatePrefix: string;
}

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const PREFIX_RE = /^[A-Z0-9][A-Z0-9/-]{2,30}$/;

function buildInitial(
  template: CertificateTemplate | null,
  fallback: { hotelName: string; prefix: string },
): FormState {
  return {
    hotelName: template?.hotel_name ?? fallback.hotelName,
    logoUrl: template?.logo_url ?? "",
    accentColor: (template?.accent_color ?? "#00704A").toUpperCase(),
    signatoryHrName: template?.signatory_hr_name ?? "",
    signatoryGmName: template?.signatory_gm_name ?? "",
    certificatePrefix: template?.certificate_prefix ?? fallback.prefix,
  };
}

function validate(form: FormState): string | null {
  const hotelName = form.hotelName.trim();
  if (hotelName.length < 2 || hotelName.length > 120) {
    return "Nama hotel harus 2-120 karakter.";
  }
  if (!HEX_RE.test(form.accentColor.trim())) {
    return "Warna aksen harus format hex, contoh #00704A.";
  }
  const hrName = form.signatoryHrName.trim();
  if (hrName.length < 2 || hrName.length > 100) {
    return "Nama penandatangan HRD harus 2-100 karakter.";
  }
  const gmName = form.signatoryGmName.trim();
  if (gmName.length < 2 || gmName.length > 100) {
    return "Nama penandatangan GM harus 2-100 karakter.";
  }
  if (!PREFIX_RE.test(form.certificatePrefix.trim().toUpperCase())) {
    return "Prefix nomor sertifikat harus 3-31 karakter (huruf besar, angka, /, atau -), contoh HIE-JKT/LJ.";
  }
  const logoUrl = form.logoUrl.trim();
  if (
    logoUrl &&
    !(logoUrl.startsWith("https://") || logoUrl.startsWith("http://") || logoUrl.startsWith("/"))
  ) {
    return "URL logo harus diawali https://, http://, atau / (aset lokal).";
  }
  if (logoUrl.length > 500) return "URL logo terlalu panjang.";
  return null;
}

export function CertificateTemplateForm({
  template,
  fallbackHotelName,
  fallbackPrefix,
  propertyCode,
  canEdit,
}: {
  template: CertificateTemplate | null;
  fallbackHotelName: string;
  fallbackPrefix: string;
  propertyCode: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const fallback = { hotelName: fallbackHotelName, prefix: fallbackPrefix };

  const [form, setForm] = useState<FormState>(() => buildInitial(template, fallback));
  const [initial, setInitial] = useState<FormState>(() => buildInitial(template, fallback));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  useExitGuard(dirty && canEdit && !submitting, "Perubahan template e-sertifikat belum tersimpan. Simpan dulu sebelum meninggalkan halaman.");

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSuccess(null);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    const validation = validate(form);
    if (validation) {
      setError(validation);
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/hr/certificate-template", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hotelName: form.hotelName.trim(),
          logoUrl: form.logoUrl.trim(),
          accentColor: form.accentColor.trim().toUpperCase(),
          signatoryHrName: form.signatoryHrName.trim(),
          signatoryGmName: form.signatoryGmName.trim(),
          certificatePrefix: form.certificatePrefix.trim().toUpperCase(),
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; message?: string }
        | null;
      if (!response.ok || !data?.ok) {
        setError(data?.error ?? "Gagal menyimpan template e-sertifikat.");
        return;
      }
      setSuccess(data.message ?? "Template e-sertifikat berhasil disimpan.");
      setInitial(form);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  const accent = HEX_RE.test(form.accentColor.trim())
    ? form.accentColor.trim().toUpperCase()
    : "#00704A";
  const exampleNumber = `${form.certificatePrefix.trim().toUpperCase() || "PREFIX"}/2026/0001`;

  return (
    <section className="card mb-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-base font-bold text-navy">Template E-Sertifikat</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Atur identitas hotel, warna aksen, penandatangan, dan prefix nomor sertifikat untuk {propertyCode}.
            Sertifikat baru mengikuti template ini saat GM mengambil keputusan final.
          </p>
        </div>
        {canEdit ? (
          dirty ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
              Belum tersimpan
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-ihg-soft px-3 py-1.5 text-[11px] font-semibold text-ihg ring-1 ring-inset ring-ihg/10">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.9} />
              Tersimpan
            </span>
          )
        ) : null}
      </div>

      {!canEdit ? (
        <div className="flex items-start gap-3 border-b border-line bg-surface/60 px-5 py-3.5 text-xs leading-relaxed text-muted">
          <Eye className="mt-0.5 h-4 w-4 shrink-0 text-navy" strokeWidth={1.8} />
          <p>
            Mode hanya baca — General Manager dapat melihat konfigurasi sertifikat, tetapi perubahan hanya dapat
            dilakukan HRD Manager properti.
          </p>
        </div>
      ) : null}

      {success ? (
        <div className="mx-5 mt-4 flex items-start gap-2.5 rounded-xl border border-ihg/20 bg-ihg-soft px-3.5 py-3 text-xs leading-relaxed text-ihg" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
          <p className="flex-1 font-medium">{success}</p>
          <button type="button" onClick={() => setSuccess(null)} aria-label="Tutup pesan" className="shrink-0">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-6 p-5 lg:grid-cols-[1.05fr_0.95fr]" noValidate>
        <div className="space-y-4">
          <div>
            <label htmlFor="tpl-hotel-name" className="label">
              Nama Hotel (2-120 karakter)
            </label>
            <input
              id="tpl-hotel-name"
              value={form.hotelName}
              onChange={(event) => update("hotelName", event.target.value)}
              maxLength={120}
              disabled={!canEdit || submitting}
              placeholder="Contoh: Holiday Inn Express Jakarta Kemayoran"
              className="input"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tpl-hr-name" className="label">
                Penandatangan HRD
              </label>
              <input
                id="tpl-hr-name"
                value={form.signatoryHrName}
                onChange={(event) => update("signatoryHrName", event.target.value)}
                maxLength={100}
                disabled={!canEdit || submitting}
                placeholder="Contoh: Rina Kartika"
                className="input"
              />
            </div>
            <div>
              <label htmlFor="tpl-gm-name" className="label">
                Penandatangan GM
              </label>
              <input
                id="tpl-gm-name"
                value={form.signatoryGmName}
                onChange={(event) => update("signatoryGmName", event.target.value)}
                maxLength={100}
                disabled={!canEdit || submitting}
                placeholder="Contoh: Andreas Wijaya"
                className="input"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tpl-prefix" className="label">
                Prefix Nomor Sertifikat
              </label>
              <input
                id="tpl-prefix"
                value={form.certificatePrefix}
                onChange={(event) =>
                  update("certificatePrefix", event.target.value.toUpperCase().slice(0, 31))
                }
                disabled={!canEdit || submitting}
                placeholder="Contoh: HIE-JKT/LJ"
                className="input font-mono text-xs"
              />
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Nomor final: <span className="font-mono text-ink">{exampleNumber}</span>
              </p>
            </div>
            <div>
              <label htmlFor="tpl-logo-url" className="label">
                URL Logo <span className="font-normal normal-case tracking-normal">(opsional)</span>
              </label>
              <input
                id="tpl-logo-url"
                value={form.logoUrl}
                onChange={(event) => update("logoUrl", event.target.value)}
                maxLength={500}
                disabled={!canEdit || submitting}
                placeholder="https://… atau /logo-hotel.png"
                className="input text-xs"
              />
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Dikosongkan akan memakai monogram huruf awal brand.
              </p>
            </div>
          </div>

          <div>
            <span className="label">
              <span className="inline-flex items-center gap-1.5">
                <Palette className="h-3.5 w-3.5" strokeWidth={1.9} />
                Warna Aksen Sertifikat
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {PROPERTY_ACCENTS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => update("accentColor", color)}
                  disabled={!canEdit || submitting}
                  aria-label={`Pilih warna aksen ${color}`}
                  className={cn(
                    "h-9 w-9 rounded-xl ring-2 ring-offset-2 transition-transform disabled:cursor-not-allowed disabled:opacity-50",
                    accent.toUpperCase() === color ? "ring-navy" : "ring-transparent hover:scale-105",
                  )}
                  style={{ backgroundColor: color }}
                />
              ))}
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={accent}
                  onChange={(event) => update("accentColor", event.target.value.toUpperCase())}
                  disabled={!canEdit || submitting}
                  aria-label="Pilih warna aksen kustom"
                  className="h-9 w-12 cursor-pointer rounded-xl border border-line bg-white p-1 disabled:cursor-not-allowed disabled:opacity-50"
                />
                <input
                  id="tpl-accent"
                  value={form.accentColor}
                  onChange={(event) => update("accentColor", event.target.value.toUpperCase().slice(0, 7))}
                  disabled={!canEdit || submitting}
                  maxLength={7}
                  className="input w-28 font-mono text-xs"
                  aria-label="Kode warna aksen hex"
                />
              </div>
            </div>
          </div>

          {error ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-700" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
              <span>{error}</span>
            </div>
          ) : null}

          {canEdit ? (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setForm(initial);
                  setError(null);
                  setSuccess(null);
                }}
                disabled={submitting || !dirty}
                className="btn-secondary btn-sm"
              >
                Batalkan Perubahan
              </button>
              <button type="submit" disabled={submitting || !dirty} className="btn-primary btn-sm">
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Menyimpan…
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" strokeWidth={1.8} />
                    Simpan Template
                  </>
                )}
              </button>
            </div>
          ) : null}
        </div>

        {/* Preview mini sertifikat */}
        <div className="space-y-2">
          <p className="label">Preview Sertifikat</p>
          <div
            className="relative overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-line"
            style={{ aspectRatio: "297 / 210" }}
          >
            <div className="absolute inset-x-0 top-0 h-2" style={{ backgroundColor: accent }} />
            <div className="flex h-full flex-col items-center justify-center px-[7%] pb-[6%] pt-[8%] text-center">
              {form.logoUrl.trim() ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.logoUrl.trim()}
                  alt="Logo hotel"
                  className="mb-2 h-8 w-auto max-w-[40%] object-contain"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <span
                  className="mb-2 flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ backgroundColor: accent }}
                >
                  {initials(form.hotelName.trim() || propertyCode)}
                </span>
              )}
              <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                IHG Hotels &amp; Resorts
              </p>
              <p className="mt-1 font-serif text-base font-semibold leading-tight text-navy">
                Sertifikat Penyelesaian
              </p>
              <div className="my-1.5 h-px w-16" style={{ backgroundColor: accent }} />
              <p className="text-[8px] uppercase tracking-[0.18em] text-slate-400">Diberikan kepada</p>
              <p className="mt-0.5 truncate font-serif text-sm font-semibold text-navy" style={{ maxWidth: "90%" }}>
                Nama Trainee
              </p>
              <p className="mt-1 truncate text-[9px] font-semibold" style={{ color: accent }}>
                {form.hotelName.trim() || "Nama Hotel"}
              </p>
              <p className="mt-2 font-mono text-[7px] text-slate-400">{exampleNumber}</p>
              <div className="mt-2 flex w-full justify-between gap-4 text-[7px] text-slate-500">
                <div className="flex-1">
                  <div className="mx-auto mb-0.5 h-px w-3/4 bg-slate-300" />
                  <span className="block truncate">{form.signatoryHrName.trim() || "HRD Manager"}</span>
                </div>
                <div className="flex-1">
                  <div className="mx-auto mb-0.5 h-px w-3/4 bg-slate-300" />
                  <span className="block truncate">{form.signatoryGmName.trim() || "General Manager"}</span>
                </div>
              </div>
            </div>
          </div>
          <p className="text-[11px] leading-relaxed text-muted">
            Preview bersifat indikatif. Tampilan cetak penuh tersedia di halaman detail sertifikat.
          </p>
        </div>
      </form>
    </section>
  );
}
