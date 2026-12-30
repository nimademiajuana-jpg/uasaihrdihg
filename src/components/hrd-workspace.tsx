"use client";

import { useState, type ReactNode } from "react";
import { HrUserForm } from "@/components/hr-user-form";
import { JourneyAnalytics } from "@/components/journey-analytics";
import { UnifiedAccountsTable } from "@/components/unified-accounts-table";
import type { ManagedUser } from "@/lib/types";

export function HrdWorkspace({
  accounts,
  initialFocusAccountId = null,
  children,
}: {
  accounts: ManagedUser[];
  initialFocusAccountId?: number | null;
  children?: ReactNode;
}) {
  const [focusAccountId, setFocusAccountId] = useState<number | null>(initialFocusAccountId);
  const [focusNonce, setFocusNonce] = useState(0);

  const activeCount = accounts.filter((account) => account.isActive).length;
  const lockedCount = accounts.filter((account) => account.mustChangePin).length;
  const traineeCount = accounts.filter((account) => account.isTrainee).length;

  function openAccount(id: number) {
    setFocusAccountId(id);
    setFocusNonce((value) => value + 1);
    window.setTimeout(() => {
      document
        .getElementById("kelola-akun-title")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  return (
    <>
      <span id="ruang-tinjauan" className="block scroll-mt-24" aria-hidden="true" />
      <section id="kelola-akun" className="scroll-mt-24" aria-labelledby="kelola-akun-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-forest">
              Manajemen Akun &amp; Trainee
            </p>
            <h2
              id="kelola-akun-title"
              className="mt-0.5 text-[20px] font-semibold tracking-[-0.01em] text-slateink sm:text-[22px]"
            >
              Kelola Akun
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#7b7f85]">
              Tambah akun di bagian atas, lalu klik salah satu akun untuk melihat detail serta aksi Reset PIN,
              Nonaktifkan/Aktifkan, atau Hapus.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-forest-soft px-2.5 py-1 text-[11px] font-semibold text-forest">
              {activeCount} aktif
            </span>
            <span className="rounded-full bg-[#f7f6f2] px-2.5 py-1 text-[11px] font-semibold text-[#5b6264] ring-1 ring-inset ring-[#e4e0d8]">
              {accounts.length - activeCount} nonaktif
            </span>
            <span className="rounded-full bg-[#f7f6f2] px-2.5 py-1 text-[11px] font-semibold text-[#5b6264] ring-1 ring-inset ring-[#e4e0d8]">
              {traineeCount} trainee
            </span>
            {lockedCount > 0 ? (
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                {lockedCount} wajib ganti PIN
              </span>
            ) : null}
          </div>
        </div>

        <div className="mb-4">
          <HrUserForm />
        </div>

        <UnifiedAccountsTable
          key={`${focusAccountId ?? "all"}-${focusNonce}`}
          users={accounts}
          focusAccountId={focusAccountId}
          focusNonce={focusNonce}
        />
      </section>

      {children}

      <div className="mt-8">
        <JourneyAnalytics accounts={accounts} onOpenAccount={openAccount} />
      </div>
    </>
  );
}
