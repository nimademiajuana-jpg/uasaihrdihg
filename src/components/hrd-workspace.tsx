"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { HrUserForm } from "@/components/hr-user-form";
import { JourneyAnalytics } from "@/components/journey-analytics";
import { UnifiedAccountsTable } from "@/components/unified-accounts-table";
import type { ManagedUser } from "@/lib/types";

export function HrdWorkspace({ accounts }: { accounts: ManagedUser[] }) {
  const [focusAccountId, setFocusAccountId] = useState<number | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);

  const activeCount = accounts.filter((account) => account.isActive).length;
  const lockedCount = accounts.filter((account) => account.mustChangePin).length;
  const traineeCount = accounts.filter((account) => account.isTrainee).length;

  function openAccount(id: number) {
    setFocusAccountId(id);
    setFocusNonce((value) => value + 1);
    window.setTimeout(() => {
      document
        .getElementById("ruang-tinjauan-title")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  return (
    <>
      <JourneyAnalytics accounts={accounts} onOpenAccount={openAccount} />

      <section className="mt-8 scroll-mt-24" aria-labelledby="ruang-tinjauan-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-forest">
              Manajemen Akun &amp; Trainee
            </p>
            <h2
              id="ruang-tinjauan-title"
              className="mt-0.5 text-[20px] font-semibold tracking-[-0.01em] text-slateink sm:text-[22px]"
            >
              Ruang Tinjauan
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#7b7f85]">
              Satu daftar untuk seluruh akun dan rekap trainee. Klik salah satu akun untuk melihat AI Auto Summary
              dan aksi Edit (Reset PIN, Nonaktifkan/Aktifkan, Hapus).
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
            <Link
              href="/reviews"
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-forest ring-1 ring-inset ring-[#d9d4cb] transition-colors hover:bg-forest-soft"
            >
              Workspace Review
              <ArrowRight className="h-3 w-3" strokeWidth={2} />
            </Link>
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
    </>
  );
}
