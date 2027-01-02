"use client";

import {
  Award,
  BookOpenCheck,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ROLE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/format";
import { isSupervisorRole, type OpsSessionUser } from "@/lib/types";

const HRD_NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/hr/verification", label: "Verifikasi", icon: ShieldCheck },
  { href: "/hr/modules", label: "Master Modul", icon: BookOpenCheck },
  { href: "/hr/certificates", label: "E-Sertifikat", icon: Award },
];

const GM_NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/reviews", label: "Pantau Tinjauan", icon: ClipboardList },
  { href: "/hr/modules", label: "Master Modul", icon: BookOpenCheck },
  { href: "/hr/certificates", label: "E-Sertifikat", icon: Award },
];

const SUPERVISOR_NAV_ITEMS = [
  { href: "/reviews", label: "Ruang Tinjauan", icon: ClipboardList },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function HrdShell({ user, children }: { user: OpsSessionUser; children: ReactNode }) {
  const pathname = usePathname();
  const isSupervisor = isSupervisorRole(user.role);
  const isGm = user.role === "gm";
  const roleLabel = ROLE_LABELS[user.role] ?? (isSupervisor ? "Supervisor Departemen" : "HRD Manager");
  const navItems = isSupervisor ? SUPERVISOR_NAV_ITEMS : isGm ? GM_NAV_ITEMS : HRD_NAV_ITEMS;
  const portalLabel = isSupervisor ? "Portal Supervisor" : isGm ? "Portal General Manager" : "Portal HRD";
  const homeHref = isSupervisor ? "/reviews" : "/dashboard";
  const homeAriaLabel = isSupervisor
    ? "IHG Learning Journey — Ruang Tinjauan Supervisor"
    : isGm
      ? "IHG Learning Journey — Dashboard General Manager"
      : "IHG Learning Journey — Dashboard HRD";
  const navAriaLabel = isSupervisor
    ? "Navigasi Supervisor"
    : isGm
      ? "Navigasi General Manager"
      : "Navigasi HRD";

  return (
    <div className="flex min-h-screen flex-col bg-cream font-poppins text-slateink">
      <header className="no-print sticky top-0 z-30 border-b border-cream-line bg-cream/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:h-[84px] sm:px-8 lg:px-10">
          <Link
            href={homeHref}
            className="flex min-w-0 items-center gap-3 sm:gap-5"
            aria-label={homeAriaLabel}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ihg-logo.svg" alt="IHG Hotels & Resorts" className="h-6 w-auto shrink-0 sm:h-7" />
            <span className="hidden h-9 w-px shrink-0 bg-[#cfcac1] sm:block" aria-hidden="true" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13px] font-semibold text-slateink sm:text-[15px]">
                {user.property.hotel_name}
              </span>
              <span className="block truncate text-[11px] text-[#7b7f85] sm:text-xs">{portalLabel}</span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center">
            <Link
              href="/settings"
              className="group flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 transition-colors sm:gap-3 sm:pr-2"
              aria-label="Buka profil dan pengaturan saya"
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

      <nav
        className="no-print border-b border-cream-line bg-cream/80"
        aria-label={navAriaLabel}
      >
        <div className="thin-scroll mx-auto flex w-full max-w-[1180px] items-center gap-1 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
          {navItems.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30",
                  active
                    ? "bg-forest-soft text-forest"
                    : "text-[#6b7078] hover:bg-white/60 hover:text-slateink",
                )}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={2} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 pb-16 pt-7 sm:px-6 sm:pt-9 lg:px-8">
        {children}

        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#e4e0d8] pt-4">
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 rounded-full px-1.5 py-1 text-xs font-semibold text-slateink transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            <Settings className="h-3.5 w-3.5" strokeWidth={2} />
            Pengaturan PIN
          </Link>
          <a
            href="/api/auth/logout"
            aria-label="Keluar dari portal"
            className="inline-flex items-center gap-1.5 rounded-full px-1.5 py-1 text-xs font-semibold text-brand transition-colors hover:text-brand-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={2} />
            Keluar
          </a>
        </div>
      </main>
    </div>
  );
}
