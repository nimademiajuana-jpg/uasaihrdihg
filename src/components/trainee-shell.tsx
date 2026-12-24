"use client";

import {
  BookOpenCheck,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DEPARTMENT_LABELS, SLUG_BY_DEPARTMENT } from "@/lib/constants";
import { cn } from "@/lib/format";
import type { OpsSessionUser } from "@/lib/types";

interface TraineeNavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

function traineeNavFor(user: OpsSessionUser): TraineeNavItem[] {
  const slug = user.department ? SLUG_BY_DEPARTMENT[user.department] : null;
  return [
    {
      href: "/dashboard",
      label: "Dashboard",
      icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.8} />,
    },
    {
      href: "/onboarding",
      label: "Onboarding Umum",
      icon: <BookOpenCheck className="h-4 w-4" strokeWidth={1.8} />,
    },
    ...(slug
      ? [
          {
            href: `/checklist/${slug}`,
            label: `Checklist ${DEPARTMENT_LABELS[user.department ?? ""] ?? user.department}`,
            icon: <ClipboardCheck className="h-4 w-4" strokeWidth={1.8} />,
          },
        ]
      : []),
    {
      href: "/profile",
      label: "Profil Saya",
      icon: <UserRound className="h-4 w-4" strokeWidth={1.8} />,
    },
    {
      href: "/settings",
      label: "Pengaturan PIN",
      icon: <Settings className="h-4 w-4" strokeWidth={1.8} />,
    },
  ];
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function TraineeShell({ user, children }: { user: OpsSessionUser; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navItems = traineeNavFor(user);
  const roleLabel = user.department
    ? `${DEPARTMENT_LABELS[user.department] ?? user.department} Trainee`
    : "Trainee";

  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointer);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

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

          <div className="relative flex shrink-0 items-center gap-1 sm:gap-2" ref={menuRef}>
            <Link
              href="/profile"
              className="group flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 transition-colors sm:gap-3 sm:pr-2"
              aria-label="Buka profil saya"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-white transition-colors group-hover:bg-brand-dark sm:h-[42px] sm:w-[42px]">
                <UserRound className="h-[22px] w-[22px]" strokeWidth={2.1} />
              </span>
              <span className="hidden text-left leading-tight sm:block">
                <span className="block max-w-[180px] truncate text-sm font-semibold text-slateink">{user.fullName}</span>
                <span className="block text-[11px] text-[#7b7f85]">{roleLabel}</span>
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setOpen((current) => !current)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#5b6264] transition-colors hover:bg-black/[0.05] hover:text-slateink"
              aria-label={open ? "Tutup menu navigasi" : "Buka menu navigasi"}
              aria-haspopup="menu"
              aria-expanded={open}
            >
              <Menu className="h-5 w-5" strokeWidth={1.9} />
            </button>

            {open ? (
              <div
                className="absolute right-0 top-[calc(100%+14px)] w-64 overflow-hidden rounded-2xl border border-[#e4e0d8] bg-white p-2 shadow-[0_24px_60px_-24px_rgba(30,41,59,0.35)]"
                role="menu"
                aria-label="Navigasi trainee"
              >
                <p className="px-3 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9a9c9e]">
                  Menu Trainee
                </p>
                {navItems.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-forest-soft text-forest"
                          : "text-[#4b5563] hover:bg-[#f5f2ec] hover:text-slateink",
                      )}
                      aria-current={active ? "page" : undefined}
                    >
                      {item.icon}
                      <span className="min-w-0 truncate">{item.label}</span>
                    </Link>
                  );
                })}
                <div className="my-1.5 border-t border-[#ece8e1]" />
                <a
                  href="/api/auth/logout"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-[#9a3507] transition-colors hover:bg-[#fbeee8]"
                >
                  <LogOut className="h-4 w-4" strokeWidth={1.8} />
                  Keluar
                </a>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1180px] flex-1 px-4 pb-16 pt-7 sm:px-6 sm:pt-9 lg:px-8">{children}</main>
    </div>
  );
}
