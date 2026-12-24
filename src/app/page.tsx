import {
  ArrowRight,
  Award,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  Save,
  Sparkles,
} from "lucide-react";
import Link from "next/link";

const FEATURES = [
  {
    icon: Save,
    title: "Autosave & Exit Guard",
    text: "Setiap centang dan catatan tersimpan otomatis di bawah 1 detik. Modal konfirmasi muncul jika keluar saat perubahan belum tersimpan.",
  },
  {
    icon: ClipboardList,
    title: "Approve → Konfirmasi Parsial",
    text: "Duty Manager meninjau per item lalu mengirim paket ke HRD & GM, tetap dapat dikirim parsial saat masa probation berakhir.",
  },
  {
    icon: Sparkles,
    title: "AI Auto-Summary",
    text: "Readiness score 0–100, strengths, gaps, dan evidence_refs dari log audit asli. HRD dan GM dapat meng-override sebelum memutuskan.",
  },
  {
    icon: Award,
    title: "E-Sertifikat Dinamis",
    text: "Template per hotel dengan logo, warna aksen, penandatangan HRD & GM, dan prefix nomor sertifikat masing-masing properti.",
  },
  {
    icon: Building2,
    title: "Isolasi Multi-Property",
    text: "Data dan akun terikat pada property_id. Setiap properti mengelola akun, modul, dan sertifikatnya sendiri tanpa saling mencampur.",
  },
  {
    icon: FileSpreadsheet,
    title: "Audit Log & Ekspor",
    text: "Perubahan PIN, pembuatan akun, approve, konfirmasi parsial, override AI, dan penerbitan sertifikat tercatat serta dapat diekspor CSV.",
  },
];

const PROGRESS_ROWS = [
  { label: "Onboarding Umum", value: 100, tone: "bg-ihg" },
  { label: "Checklist Front Office", value: 80, tone: "bg-ihg" },
  { label: "Kelengkapan Paket", value: 90, tone: "bg-amber-500" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-line/80 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ihg text-[13px] font-extrabold tracking-tight text-white shadow-sm">
              IHG
            </span>
            <div className="leading-tight">
              <p className="text-sm font-bold text-navy">Learning Journey Tracker</p>
              <p className="text-[11px] text-muted">IHG Hotels &amp; Resorts · Multi-Property</p>
            </div>
          </Link>
          <nav className="flex items-center gap-2">
            <Link href="/login" className="btn-primary">
              Masuk Portal
              <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{
              backgroundImage:
                "radial-gradient(circle at 85% 10%, rgba(0,112,74,0.12), transparent 34%), radial-gradient(circle at 8% 75%, rgba(27,54,93,0.08), transparent 32%)",
            }}
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-12 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:pb-24 lg:pt-20">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-ihg/15 bg-ihg-soft px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ihg">
                <BadgeCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
                UAS AI in Business · Opsi A
              </p>
              <h1 className="mt-5 text-4xl font-bold leading-[1.12] tracking-tight text-navy sm:text-5xl">
                Learning Journey yang terukur, dari onboarding hingga{" "}
                <span className="text-ihg">e-sertifikat.</span>
              </h1>
              <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base">
                Menggantikan buku cetak Learning Journey dengan alur digital multi-property: checklist onboarding umum dan 8
                departemen, autosave, approve per item, konfirmasi parsial, AI Auto-Summary, dan keputusan akhir HRD &amp; GM.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/login" className="btn-primary px-5 py-3">
                  Masuk Portal Operasional
                  <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                </Link>
              </div>
              <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-6">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">Level akses</dt>
                  <dd className="mt-1 text-2xl font-bold text-navy">4</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">Departemen</dt>
                  <dd className="mt-1 text-2xl font-bold text-navy">8</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">Target review</dt>
                  <dd className="mt-1 text-2xl font-bold text-navy">≤ 1 hari</dd>
                </div>
              </dl>
            </div>

            {/* Mock dashboard */}
            <div className="relative">
              <div className="absolute -inset-4 -z-0 rounded-[2rem] bg-gradient-to-br from-ihg/15 via-transparent to-navy/10 blur-2xl" />
              <div className="card relative overflow-hidden p-0 shadow-xl shadow-navy/10">
                <div className="flex items-center justify-between bg-navy px-5 py-4 text-white">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-300">Holiday Inn Express</p>
                    <p className="text-sm font-bold">Jakarta Kemayoran · JKTKM</p>
                  </div>
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-200">Portal HRD</span>
                </div>
                <div className="space-y-5 p-5 sm:p-6">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-surface p-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Trainee</p>
                      <p className="mt-1 text-2xl font-bold text-navy">4</p>
                    </div>
                    <div className="rounded-xl bg-surface p-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Parsial</p>
                      <p className="mt-1 text-2xl font-bold text-amber-600">1</p>
                    </div>
                    <div className="rounded-xl bg-surface p-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Sertifikat</p>
                      <p className="mt-1 text-2xl font-bold text-ihg">1</p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-line p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-ink">Citra Lestari</p>
                        <p className="text-[11px] text-muted">F&amp;B Service · Paket parsial terkonfirmasi</p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
                        Parsial
                      </span>
                    </div>
                    <div className="mt-4 space-y-3">
                      {PROGRESS_ROWS.map((row) => (
                        <div key={row.label}>
                          <div className="mb-1 flex items-center justify-between text-[11px] font-medium">
                            <span className="text-ink">{row.label}</span>
                            <span className="text-muted">{row.value}%</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div className={`h-full rounded-full ${row.tone}`} style={{ width: `${row.value}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 rounded-2xl bg-ihg-soft/70 p-4">
                    <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full bg-white text-navy shadow-sm ring-4 ring-ihg/15">
                      <span className="text-xl font-bold leading-none">56</span>
                      <span className="text-[9px] font-semibold uppercase tracking-wider text-muted">/100</span>
                    </div>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-ihg">
                        <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} />
                        AI Auto-Summary
                      </p>
                      <p className="mt-1 text-sm font-semibold text-navy">Rekomendasi: Perpanjang Probation</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                        Berbasis 10 item checklist, 8 bukti tinjauan, dan konfirmasi parsial Duty Manager.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-white">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="max-w-2xl">
              <p className="section-label mb-2">Kemampuan utama</p>
              <h2 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
                Satu alur kerja untuk Trainee, Duty Manager, HRD, dan GM.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Setiap peran melihat dan mengerjakan bagiannya masing-masing, dengan isolasi properti di sisi server dan jejak audit
                yang dapat ditelusuri.
              </p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <article key={feature.title} className="rounded-2xl border border-line bg-surface/50 p-5 transition-shadow hover:shadow-md">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-ihg shadow-sm ring-1 ring-line">
                    <feature.icon className="h-5 w-5" strokeWidth={1.7} />
                  </span>
                  <h3 className="mt-4 text-sm font-bold text-navy">{feature.title}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-muted">{feature.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card flex flex-col justify-between overflow-hidden p-6 sm:p-8">
              <div>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-ihg-soft text-ihg">
                  <CheckCircle2 className="h-5 w-5" strokeWidth={1.7} />
                </span>
                <h3 className="mt-4 text-xl font-bold text-navy">Portal Operasional</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Untuk Trainee/Probation, Duty Manager, HRD Manager, dan General Manager. Login dengan username dan 6-digit PIN.
                </p>
              </div>
              <Link href="/login" className="btn-primary mt-6 self-start">
                Masuk Portal Operasional
                <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
              </Link>
            </div>
            <div className="card flex flex-col justify-between overflow-hidden p-6 sm:p-8">
              <div>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <BadgeCheck className="h-5 w-5" strokeWidth={1.7} />
                </span>
                <h3 className="mt-4 text-xl font-bold text-navy">Empat Level Akses</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Trainee/Probation, Duty Manager, HRD Manager, dan General Manager — masing-masing memiliki menu dan
                  kewenangan berbeda dalam satu properti.
                </p>
              </div>
              <ul className="mt-5 grid gap-2 text-[13px] leading-relaxed text-muted">
                <li><span className="font-semibold text-ink">Trainee / Probation</span> — mengisi checklist onboarding &amp; departemen.</li>
                <li><span className="font-semibold text-ink">Duty Manager</span> — meninjau item dan mengonfirmasi paket.</li>
                <li><span className="font-semibold text-ink">HRD Manager</span> — verifikasi paket, kelola akun, modul, dan sertifikat.</li>
                <li><span className="font-semibold text-ink">General Manager</span> — keputusan final dan penerbitan e-sertifikat.</li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-5 py-6 text-[11px] text-muted sm:flex-row sm:items-center sm:px-8">
          <p>IHG Learning Journey Tracker v1.1 · Prototipe UAS AI in Business (Opsi A)</p>
          <p>Data dummy · Keputusan akhir tetap berada pada HRD dan General Manager.</p>
        </div>
      </footer>
    </div>
  );
}
