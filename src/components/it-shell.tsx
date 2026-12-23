"use client";

import {
  Building2,
  LogOut,
  Menu,
  ScrollText,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { cn, initials } from "@/lib/format";
import type { ItSessionUser } from "@/lib/types";

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/it/hotels",
    label: "Properti IHG",
    icon: <Building2 className="h-[18px] w-[18px]" strokeWidth={1.7} />,
  },
  {
    href: "/it/hrd-managers",
    label: "HRD Manager",
    icon: <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.7} />,
  },
  {
    href: "/it/accounts",
    label: "Akun Operasional",
    icon: <Users className="h-[18px] w-[18px]" strokeWidth={1.7} />,
  },
  {
    href: "/it/audit-auth",
    label: "Audit & Auth",
    icon: <ScrollText className="h-[18px] w-[18px]" strokeWidth={1.7} />,
  },
];

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarContent({
  user,
  pathname,
  onNavigate,
}: {
  user: ItSessionUser;
  pathname: string;
  onNavigate?: () => void;
}) {
  const property = user.selectedProperty;
  return (
    <div className="flex h-full flex-col bg-navy text-white">
      <div className="flex items-center gap-3 px-5 pb-5 pt-6">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-[13px] font-extrabold tracking-tight text-white shadow-lg shadow-black/20">
          IT
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold tracking-tight">Portal IT</p>
          <p className="truncate text-[11px] text-slate-300">IHG Multi-Property</p>
        </div>
      </div>

      <div className="mx-4 mb-5 rounded-xl border border-white/10 bg-white/[0.06] p-3.5">
        <div className="flex items-start gap-2.5">
          <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" strokeWidth={1.7} />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-300">
              Properti Terpilih
            </p>
            <p className="mt-1 text-sm font-semibold leading-snug text-white">
              {property ? property.hotel_name : "Belum dipilih"}
            </p>
            <p className="mt-1 text-[11px] text-slate-300">
              {property ? `${property.code} · ${property.brand}` : "Buka menu Properti IHG"}
            </p>
          </div>
        </div>
      </div>

      <nav className="thin-scroll flex-1 space-y-1 overflow-y-auto px-3" aria-label="Navigasi portal IT">
        <p className="px-3 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
          Menu
        </p>
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-[#0F766E] text-white shadow-md shadow-black/15"
                  : "text-slate-300 hover:bg-white/[0.07] hover:text-white",
              )}
              aria-current={active ? "page" : undefined}
            >
              <span className={cn(active ? "text-white" : "text-slate-400")}>{item.icon}</span>
              <span className="min-w-0 truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white ring-1 ring-white/15">
            {initials(user.fullName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user.fullName}</p>
            <p className="truncate text-[11px] text-slate-300">{user.email}</p>
          </div>
        </div>
        <a
          href="/api/it/auth/logout"
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={1.8} />
          Keluar dari Portal IT
        </a>
      </div>
    </div>
  );
}

export function ItShell({ user, children }: { user: ItSessionUser; children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [menuOpen]);

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar desktop */}
      <aside className="no-print sticky top-0 hidden h-screen w-72 shrink-0 lg:block">
        <SidebarContent user={user} pathname={pathname} />
      </aside>

      {/* Topbar mobile */}
      <div className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-[11px] font-extrabold text-white">
            IT
          </span>
          <div className="leading-tight">
            <p className="text-sm font-bold text-navy">Portal IT</p>
            <p className="text-[10px] text-muted">
              {user.selectedProperty ? user.selectedProperty.code : "Belum ada properti"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="rounded-xl border border-line p-2 text-navy transition-colors hover:bg-surface"
          aria-label="Buka menu navigasi"
        >
          <Menu className="h-5 w-5" strokeWidth={1.8} />
        </button>
      </div>

      {/* Drawer mobile */}
      {menuOpen ? (
        <div className="no-print fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi">
          <button
            type="button"
            className="absolute inset-0 bg-navy/60 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
            aria-label="Tutup menu navigasi"
          />
          <div className="absolute inset-y-0 left-0 w-[86%] max-w-xs shadow-2xl">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="absolute right-3 top-4 z-10 rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Tutup menu navigasi"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent user={user} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar desktop */}
        <header className="no-print sticky top-0 z-20 hidden h-16 items-center justify-between border-b border-line bg-white/85 px-8 backdrop-blur lg:flex">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="font-semibold uppercase tracking-wider">Portal IT Terisolasi</span>
            <span className="text-slate-300">/</span>
            <span className="font-semibold text-navy">
              {user.selectedProperty ? user.selectedProperty.hotel_name : "Belum ada properti"}
            </span>
            <span className="ml-2 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] ring-1 ring-inset ring-[#0F766E]/20">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
              Tidak ada akses Learning Journey
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-semibold leading-tight text-ink">{user.fullName}</p>
              <p className="text-[11px] text-muted">{user.email}</p>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-xs font-bold text-[#0F766E] ring-1 ring-inset ring-[#0F766E]/10">
              {initials(user.fullName)}
            </span>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>

        <footer className="no-print px-4 pb-8 text-[11px] leading-relaxed text-muted sm:px-6 lg:px-8">
          Portal IT IHG Learning Journey Tracker · Akses terbatas pada manajemen properti, HRD Manager, kredensial
          akun, dan audit autentikasi.
        </footer>
      </div>
    </div>
  );
}
