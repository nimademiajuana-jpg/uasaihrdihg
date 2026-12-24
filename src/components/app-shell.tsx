"use client";

import {
  Award,
  BookOpenCheck,
  Building2,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { TraineeShell } from "@/components/trainee-shell";
import {
  DEPARTMENT_LABELS,
  ROLE_LABELS,
  SLUG_BY_DEPARTMENT,
} from "@/lib/constants";
import { cn, initials } from "@/lib/format";
import type { OpsSessionUser } from "@/lib/types";

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  exact?: boolean;
}

function navItemsFor(user: OpsSessionUser): NavItem[] {
  const dashboard: NavItem = {
    href: "/dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard className="h-[18px] w-[18px]" strokeWidth={1.7} />,
  };
  const settings: NavItem = {
    href: "/settings",
    label: "Pengaturan PIN",
    icon: <Settings className="h-[18px] w-[18px]" strokeWidth={1.7} />,
  };

  if (user.role === "trainee") {
    const slug = user.department ? SLUG_BY_DEPARTMENT[user.department] : null;
    return [
      dashboard,
      { href: "/onboarding", label: "Onboarding Umum", icon: <BookOpenCheck className="h-[18px] w-[18px]" strokeWidth={1.7} /> },
      ...(slug
        ? [
            {
              href: `/checklist/${slug}`,
              label: `Checklist ${user.department}`,
              icon: <ClipboardCheck className="h-[18px] w-[18px]" strokeWidth={1.7} />,
            },
          ]
        : []),
      settings,
    ];
  }
  if (user.role === "duty_manager") {
    return [
      dashboard,
      { href: "/reviews", label: "Tinjau Trainee", icon: <ClipboardList className="h-[18px] w-[18px]" strokeWidth={1.7} /> },
      settings,
    ];
  }
  if (user.role === "hrd") {
    return [
      dashboard,
      { href: "/reviews", label: "Pantau Tinjauan", icon: <ClipboardList className="h-[18px] w-[18px]" strokeWidth={1.7} /> },
      { href: "/hr/users", label: "Akun Operasional", icon: <Users className="h-[18px] w-[18px]" strokeWidth={1.7} /> },
      { href: "/hr/modules", label: "Master Modul", icon: <BookOpenCheck className="h-[18px] w-[18px]" strokeWidth={1.7} /> },
      { href: "/hr/certificates", label: "E-Sertifikat", icon: <Award className="h-[18px] w-[18px]" strokeWidth={1.7} /> },
      settings,
    ];
  }
  // General Manager
  return [
    dashboard,
    { href: "/reviews", label: "Pantau Tinjauan", icon: <ClipboardList className="h-[18px] w-[18px]" strokeWidth={1.7} /> },
    { href: "/hr/modules", label: "Lihat Modul", icon: <BookOpenCheck className="h-[18px] w-[18px]" strokeWidth={1.7} /> },
    { href: "/hr/certificates", label: "E-Sertifikat", icon: <Award className="h-[18px] w-[18px]" strokeWidth={1.7} /> },
    settings,
  ];
}

function isActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  if (item.href === "/dashboard") return pathname === "/dashboard";
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function SidebarContent({
  user,
  navItems,
  pathname,
  onNavigate,
}: {
  user: OpsSessionUser;
  navItems: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-navy text-white">
      <div className="flex items-center gap-3 px-5 pb-5 pt-6">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ihg text-[13px] font-extrabold tracking-tight text-white shadow-lg shadow-black/20">
          IHG
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold tracking-tight">Learning Journey</p>
          <p className="truncate text-[11px] text-slate-300">Tracker · Multi-Property</p>
        </div>
      </div>

      <div className="mx-4 mb-5 rounded-xl border border-white/10 bg-white/[0.06] p-3.5">
        <div className="flex items-start gap-2.5">
          <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" strokeWidth={1.7} />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-300">Properti Aktif</p>
            <p className="mt-1 text-sm font-semibold leading-snug text-white">{user.property.hotel_name}</p>
            <p className="mt-1 text-[11px] text-slate-300">
              {user.property.code} · {user.property.brand}
            </p>
          </div>
        </div>
      </div>

      <nav className="thin-scroll flex-1 space-y-1 overflow-y-auto px-3" aria-label="Navigasi utama">
        <p className="px-3 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Menu</p>
        {navItems.map((item) => {
          const active = isActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-ihg text-white shadow-md shadow-black/15"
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
            <p className="truncate text-[11px] text-slate-300">
              {ROLE_LABELS[user.role]}
              {user.role === "duty_manager" && user.department
                ? ` · ${DEPARTMENT_LABELS[user.department] ?? user.department}`
                : ""}
            </p>
          </div>
        </div>
        <a
          href="/api/auth/logout"
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={1.8} />
          Keluar dari Portal
        </a>
      </div>
    </div>
  );
}

export function AppShell({ user, children }: { user: OpsSessionUser; children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const navItems = navItemsFor(user);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [menuOpen]);

  // Trainee memakai shell desain Learning Journey (header bersih tanpa sidebar).
  if (user.role === "trainee") {
    return <TraineeShell user={user}>{children}</TraineeShell>;
  }

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar desktop */}
      <aside className="no-print sticky top-0 hidden h-screen w-72 shrink-0 lg:block">
        <SidebarContent user={user} navItems={navItems} pathname={pathname} />
      </aside>

      {/* Topbar mobile */}
      <div className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ihg text-[11px] font-extrabold text-white">
            IHG
          </span>
          <div className="leading-tight">
            <p className="text-sm font-bold text-navy">Learning Journey</p>
            <p className="text-[10px] text-muted">{user.property.code} · {ROLE_LABELS[user.role]}</p>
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
            aria-label="Tutup menu"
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
            <SidebarContent
              user={user}
              navItems={navItems}
              pathname={pathname}
              onNavigate={() => setMenuOpen(false)}
            />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar desktop */}
        <header className="no-print sticky top-0 z-20 hidden h-16 items-center justify-between border-b border-line bg-white/85 px-8 backdrop-blur lg:flex">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="font-semibold uppercase tracking-wider">Portal Operasional</span>
            <span className="text-slate-300">/</span>
            <span className="font-semibold text-navy">{ROLE_LABELS[user.role]}</span>
            <span className="ml-2 inline-flex items-center gap-1.5 rounded-full bg-ihg-soft px-2.5 py-1 text-[11px] font-semibold text-ihg">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.8} />
              {user.property.code}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-semibold leading-tight text-ink">{user.fullName}</p>
              <p className="text-[11px] text-muted">
                {ROLE_LABELS[user.role]}
                {user.role === "duty_manager" && user.department ? ` · ${user.department}` : ""}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ihg-soft text-xs font-bold text-ihg ring-1 ring-inset ring-ihg/10">
              {initials(user.fullName)}
            </span>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>

        <footer className="no-print px-4 pb-8 text-[11px] leading-relaxed text-muted sm:px-6 lg:px-8">
          IHG Learning Journey Tracker v1.1 · Data demo untuk UAS AI in Business · Keputusan akhir tetap berada pada HRD dan GM.
        </footer>
      </div>
    </div>
  );
}
