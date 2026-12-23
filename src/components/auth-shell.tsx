import { CheckCircle2, Database, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

const OPS_POINTS = [
  "Checklist onboarding umum dan 8 departemen dalam satu alur digital.",
  "Autosave di bawah 1 detik dengan exit guard saat perubahan belum tersimpan.",
  "Approve per item, konfirmasi parsial, AI Auto-Summary, dan e-sertifikat dinamis.",
];

const IT_POINTS = [
  "Login terpisah menggunakan email hotel dan kata sandi ter-hash.",
  "Pilih properti IHG, kelola HRD Manager paten, dan reset kredensial akun.",
  "Portal IT terisolasi: tidak dapat masuk ke halaman Learning Journey.",
];

export function AuthShell({
  variant,
  children,
}: {
  variant: "ops" | "it";
  children: ReactNode;
}) {
  const isIt = variant === "it";
  const points = isIt ? IT_POINTS : OPS_POINTS;

  return (
    <div className="min-h-screen bg-surface lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-navy px-10 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div
          className="pointer-events-none absolute inset-0 opacity-80"
          style={{
            backgroundImage:
              "radial-gradient(circle at 12% 10%, rgba(0,112,74,0.55), transparent 38%), radial-gradient(circle at 88% 82%, rgba(20,184,166,0.22), transparent 36%), linear-gradient(140deg, rgba(255,255,255,0.04) 0%, transparent 45%)",
          }}
        />
        <div className="relative">
          <Link href="/" className="inline-flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ihg text-sm font-extrabold tracking-tight text-white shadow-lg shadow-black/20">
              IHG
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight">IHG Hotels &amp; Resorts</p>
              <p className="text-[11px] text-slate-300">Learning Journey Tracker · Multi-Property</p>
            </div>
          </Link>

          <div className="mt-16 max-w-xl">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
              {isIt ? "Portal IT Terisolasi" : "Portal Operasional"}
            </p>
            <h1 className="text-4xl font-bold leading-[1.15] tracking-tight xl:text-[44px]">
              {isIt ? (
                <>
                  Kendalikan akses
                  <br />
                  <span className="text-emerald-300">lintas properti IHG.</span>
                </>
              ) : (
                <>
                  Dari buku cetak ke
                  <br />
                  <span className="text-emerald-300">Learning Journey digital.</span>
                </>
              )}
            </h1>
            <p className="mt-5 text-[15px] leading-relaxed text-slate-200">
              {isIt
                ? "Kelola identitas HRD Manager paten dan kredensial akun operasional untuk setiap hotel tanpa mencampur akses infrastruktur IT dengan alur Learning Journey."
                : "Pantau onboarding umum, checklist departemen, approval berjenjang, hingga penerbitan e-sertifikat dalam satu platform yang terisolasi per properti."}
            </p>

            <ul className="mt-9 space-y-4">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm leading-relaxed text-slate-200">
                  <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-emerald-300" strokeWidth={1.7} />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="relative mt-12 flex flex-wrap gap-2 text-[11px] font-semibold text-slate-200">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5">
            <Sparkles className="h-3.5 w-3.5 text-emerald-300" strokeWidth={1.8} />
            AI Auto-Summary + override manusia
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5">
            <Database className="h-3.5 w-3.5 text-emerald-300" strokeWidth={1.8} />
            PostgreSQL (Neon) · siap serverless
          </span>
        </div>
      </section>

      <section className="flex min-h-screen flex-col px-5 py-8 sm:px-10 lg:justify-center lg:px-14 xl:px-24">
        <div className="mb-8 flex items-center justify-between lg:hidden">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ihg text-[11px] font-extrabold text-white">IHG</span>
            <div className="leading-tight">
              <p className="text-sm font-bold text-navy">Learning Journey</p>
              <p className="text-[10px] text-muted">Tracker · Multi-Property</p>
            </div>
          </Link>
          <Link href={isIt ? "/login" : "/it/login"} className="text-xs font-semibold text-ihg hover:underline">
            {isIt ? "Portal Operasional" : "Portal IT"}
          </Link>
        </div>
        <div className="mx-auto w-full max-w-md">{children}</div>
        <p className="mx-auto mt-10 w-full max-w-md text-center text-[11px] leading-relaxed text-muted">
          UAS AI in Business — Opsi A · Gunakan data dummy. Jangan memasukkan data tamu atau kredensial produksi.
        </p>
      </section>
    </div>
  );
}
