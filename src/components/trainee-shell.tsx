"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { DEPARTMENT_LABELS, ROLE_LABELS } from "@/lib/constants";
import type { OpsSessionUser } from "@/lib/types";

export function TraineeShell({ user, children }: { user: OpsSessionUser; children: ReactNode }) {
  const participantLabel = ROLE_LABELS[user.role] ?? "Trainee";
  const roleLabel = user.department
    ? `${DEPARTMENT_LABELS[user.department] ?? user.department} ${participantLabel}`
    : participantLabel;

  return (
    <div className="flex min-h-screen flex-col bg-cream font-poppins text-slateink">
      <header className="no-print sticky top-0 z-30 border-b border-cream-line bg-cream/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:h-[84px] sm:px-8 lg:px-10">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-3 sm:gap-5" aria-label="IHG Learning Journey — Dashboard">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ihg-logo.svg" alt="IHG Hotels & Resorts" className="h-6 w-auto shrink-0 sm:h-7" />
            <span className="hidden h-9 w-px shrink-0 bg-[#cfcac1] sm:block" aria-hidden="true" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13px] font-semibold text-slateink sm:text-[15px]">
                {user.property.hotel_name}
              </span>
              <span className="block truncate text-[11px] text-[#7b7f85] sm:text-xs">Learning during Training</span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center">
            <Link
              href="/profile"
              className="group flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 transition-colors sm:gap-3 sm:pr-2"
              aria-label="Buka profil saya"
            >
              {user.photoUrl ? (
                <span className="flex h-10 w-10 shrink-0 overflow-hidden rounded-full border-2 border-brand bg-cream transition-colors group-hover:border-brand-dark sm:h-[42px] sm:w-[42px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={user.photoUrl}
                    alt={`Foto profil ${user.fullName}`}
                    className="h-full w-full object-cover"
                  />
                </span>
              ) : (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-white transition-colors group-hover:bg-brand-dark sm:h-[42px] sm:w-[42px]">
                  <UserRound className="h-[22px] w-[22px]" strokeWidth={2.1} />
                </span>
              )}
              <span className="hidden text-left leading-tight sm:block">
                <span className="block max-w-[180px] truncate text-sm font-semibold text-slateink">{user.fullName}</span>
                <span className="block text-[11px] text-[#7b7f85]">{roleLabel}</span>
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 pb-16 pt-7 sm:px-6 sm:pt-9 lg:px-8">{children}</main>
    </div>
  );
}
