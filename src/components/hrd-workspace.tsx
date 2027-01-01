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

  const participantAccounts = accounts.filter((account) => account.isTrainee);
  const supervisorAccounts = accounts.filter((account) => account.role === "supervisor");
  const hrdStaffAccounts = accounts.filter((account) => account.role === "hrd_staff");
  const focusInParticipant =
    focusAccountId != null && participantAccounts.some((account) => account.id === focusAccountId);
  const focusInSupervisor =
    focusAccountId != null && supervisorAccounts.some((account) => account.id === focusAccountId);
  const focusInHrdStaff =
    focusAccountId != null && hrdStaffAccounts.some((account) => account.id === focusAccountId);
  const activeCount = accounts.filter((account) => account.isActive).length;
  const lockedCount = accounts.filter((account) => account.mustChangePin).length;
  const traineeCount = participantAccounts.length;
  const supervisorCount = supervisorAccounts.length;
  const hrdStaffCount = hrdStaffAccounts.length;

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
            <span className="rounded-full bg-[#f7f6f2] px-2.5 py-1 text-[11px] font-semibold text-[#5b6264] ring-1 ring-inset ring-[#e4e0d8]">
              {supervisorCount} supervisor
            </span>
            <span className="rounded-full bg-[#f7f6f2] px-2.5 py-1 text-[11px] font-semibold text-[#5b6264] ring-1 ring-inset ring-[#e4e0d8]">
              {hrdStaffCount} HRD Staff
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

        <div className="space-y-4">
          <UnifiedAccountsTable
            key={focusInParticipant ? `trainee-${focusAccountId}-${focusNonce}` : "trainee"}
            users={participantAccounts}
            focusAccountId={focusInParticipant ? focusAccountId : null}
            focusNonce={focusNonce}
            sectionId="daftar-trainee"
            title="Daftar Trainee"
            emptyMessage="Belum ada akun Trainee atau Probation pada properti ini."
            showNote={false}
          />
          <UnifiedAccountsTable
            key={focusInSupervisor ? `supervisor-${focusAccountId}-${focusNonce}` : "supervisor"}
            users={supervisorAccounts}
            focusAccountId={focusInSupervisor ? focusAccountId : null}
            focusNonce={focusNonce}
            sectionId="daftar-supervisor"
            title="Daftar Supervisor Departemen"
            emptyMessage="Belum ada akun Supervisor Departemen pada properti ini. Buat melalui formulir Tambah Akun di atas."
          />
          <UnifiedAccountsTable
            key={focusInHrdStaff ? `hrd-staff-${focusAccountId}-${focusNonce}` : "hrd-staff"}
            users={hrdStaffAccounts}
            focusAccountId={focusInHrdStaff ? focusAccountId : null}
            focusNonce={focusNonce}
            sectionId="pengaturan-akun-hrd"
            title="Pengaturan Akun HRD"
            emptyMessage="Belum ada akun HRD Staff pada properti ini. Buat melalui formulir Tambah Akun di atas."
          />
        </div>
      </section>

      {children}

      <div className="mt-8">
        <JourneyAnalytics accounts={accounts} onOpenAccount={openAccount} />
      </div>
    </>
  );
}
