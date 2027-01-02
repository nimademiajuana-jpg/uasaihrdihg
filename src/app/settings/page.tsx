import { ArrowLeft, Building2, KeyRound, LogOut, ShieldAlert, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChangePinForm } from "@/components/change-pin-form";
import { InitialsAvatar } from "@/components/ui";
import { getOpsSession } from "@/lib/auth";
import { DEPARTMENT_LABELS, ROLE_LABELS } from "@/lib/constants";
import { homePathForRole } from "@/lib/navigation";
import { isParticipantRole, isSupervisorRole } from "@/lib/types";

export const metadata: Metadata = { title: "Pengaturan PIN" };

export default async function SettingsPage() {
  const user = await getOpsSession();
  if (!user) redirect("/login");

  const backHref = homePathForRole(user.role, user.department);
  const backLabel = isParticipantRole(user.role)
    ? "Checklist"
    : isSupervisorRole(user.role)
      ? "Ruang Tinjauan"
      : "Dashboard";

  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ihg text-[11px] font-extrabold text-white">IHG</span>
            <div className="leading-tight">
              <p className="text-sm font-bold text-navy">Learning Journey Tracker</p>
              <p className="text-[10px] text-muted">{user.property.hotel_name}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!user.mustChangePin ? (
              <Link href={backHref} className="btn-ghost btn-sm">
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
                {backLabel}
              </Link>
            ) : null}
            <a href="/api/auth/logout" className="btn-secondary btn-sm">
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.8} />
              Keluar
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-12">
        <div className="mb-6">
          <p className="section-label mb-2">Akun &amp; Keamanan</p>
          <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">Pengaturan PIN</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Perbarui 6-digit PIN operasional Anda secara berkala. PIN disimpan dalam bentuk hash dan tidak pernah ditampilkan di log
            audit.
          </p>
        </div>

        {user.mustChangePin ? (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm leading-relaxed text-amber-800" role="alert">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.8} />
            <div>
              <p className="font-semibold">PIN Anda telah direset oleh HRD.</p>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-700">
                Demi keamanan akun, Anda wajib mengganti PIN sementara sebelum dapat mengakses halaman Learning Journey.
              </p>
            </div>
          </div>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <aside className="card h-fit p-6">
            <div className="flex items-center gap-4">
              <InitialsAvatar name={user.fullName} photoUrl={user.photoUrl} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-base font-bold text-navy">{user.fullName}</p>
                <p className="mt-0.5 text-xs text-muted">{ROLE_LABELS[user.role]}</p>
              </div>
            </div>
            <dl className="mt-6 space-y-4 border-t border-line pt-5 text-sm">
              <div className="flex items-start gap-3">
                <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.7} />
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">Username</dt>
                  <dd className="mt-0.5 font-mono text-xs font-semibold text-ink">{user.username}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.7} />
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">Properti</dt>
                  <dd className="mt-0.5 text-xs font-semibold text-ink">{user.property.hotel_name}</dd>
                  <dd className="text-[11px] text-muted">{user.property.code} · {user.property.brand}</dd>
                </div>
              </div>
              {user.department ? (
                <div className="flex items-start gap-3">
                  <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-muted" strokeWidth={1.7} />
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">Departemen</dt>
                    <dd className="mt-0.5 text-xs font-semibold text-ink">
                      {DEPARTMENT_LABELS[user.department] ?? user.department}
                    </dd>
                  </div>
                </div>
              ) : null}
            </dl>
            <p className="mt-6 rounded-xl bg-surface px-3.5 py-3 text-[11px] leading-relaxed text-muted">
              Lupa PIN? Hubungi HRD properti Anda untuk reset darurat.
            </p>
          </aside>

          <section className="card p-6 sm:p-7">
            <h2 className="text-base font-bold text-navy">
              {user.mustChangePin ? "Buat PIN baru" : "Ganti PIN"}
            </h2>
            <p className="mb-6 mt-1 text-xs leading-relaxed text-muted">
              Masukkan PIN lama, PIN baru, lalu ulangi PIN baru untuk konfirmasi.
            </p>
            <ChangePinForm mustChangePin={user.mustChangePin} />
          </section>
        </div>
      </main>
    </div>
  );
}
