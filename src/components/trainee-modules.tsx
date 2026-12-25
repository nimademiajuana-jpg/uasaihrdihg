"use client";

import { ArrowRight, Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { groupModuleItemsByDivision } from "@/lib/divisions";
import { cn } from "@/lib/format";
import type { TraineeModuleItem } from "@/lib/types";

const STATUS_BADGE: Record<string, { label: string; className: string } | undefined> = {
  approved: { label: "Approved by Supervisor", className: "bg-[#dff3e7] text-forest" },
  submitted: { label: "Menunggu tinjauan", className: "bg-[#eef0f2] text-[#5b6264]" },
  revision: { label: "Perlu revisi", className: "bg-amber-100 text-amber-800" },
  incomplete: { label: "Belum lengkap", className: "bg-red-100 text-red-700" },
};

function ModuleCheck({ checked }: { checked: boolean }) {
  return checked ? (
    <span
      className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] bg-[#8a8d95] text-white"
      aria-label="Sudah dicentang"
    >
      <Check className="h-3 w-3" strokeWidth={3.2} />
    </span>
  ) : (
    <span
      className="mt-0.5 block h-[18px] w-[18px] shrink-0 rounded-[4px] border-[1.5px] border-[#8a8d95]"
      aria-label="Belum dicentang"
    />
  );
}

export function TraineeModules({
  modules,
  departmentLabel,
  departmentSlug,
  counts,
}: {
  modules: TraineeModuleItem[];
  departmentLabel: string;
  departmentSlug: string | null;
  counts: { total: number; filled: number; approved: number };
}) {
  const [open, setOpen] = useState(true);
  const [openDivision, setOpenDivision] = useState<string | null>(null);
  const checklistHref = departmentSlug ? `/checklist/${departmentSlug}` : "/dashboard";
  const divisions = useMemo(() => groupModuleItemsByDivision(modules), [modules]);

  return (
    <section className="overflow-hidden rounded-2xl border border-[#e4e0d8] bg-white shadow-[0_1px_3px_rgba(30,41,59,0.04)]">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#fbfaf7] sm:px-7 sm:py-[18px]"
        aria-expanded={open}
      >
        <span className="flex min-w-0 items-center gap-3">
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-[#6b7078] transition-transform duration-200",
              !open && "-rotate-90",
            )}
            strokeWidth={2}
          />
          <span className="truncate text-[15px] font-medium text-slateink sm:text-base">{departmentLabel}</span>
        </span>
        <span className="hidden shrink-0 items-center gap-5 text-xs text-[#8a8d95] sm:flex">
          <span>
            Completed:{" "}
            <span className="font-semibold text-[#5b6264]">
              {counts.filled} / {counts.total}
            </span>
          </span>
          <span>
            Verified:{" "}
            <span className="font-semibold text-[#5b6264]">
              {counts.approved} / {counts.total}
            </span>
          </span>
        </span>
      </button>

      {open ? (
        <div className="border-t border-[#efebe4] px-5 pb-5 pt-4 sm:px-7 sm:pb-6 sm:pt-5">
          <p className="mb-4 text-[11px] text-[#8a8d95] sm:hidden">
            Completed: <span className="font-semibold text-[#5b6264]">{counts.filled} / {counts.total}</span> · Verified:{" "}
            <span className="font-semibold text-[#5b6264]">{counts.approved} / {counts.total}</span>
          </p>

          {modules.length === 0 ? (
            <p className="text-sm text-[#8a8d95]">Belum ada modul departemen untuk akun ini.</p>
          ) : (
            <>
              <p className="text-[11px] leading-relaxed text-[#8a8d95]">
                Klik divisi untuk melihat daftar modul yang sudah dikerjakan dan dipahami.
              </p>

              <div className="mt-3 space-y-2.5">
                {divisions.map((group) => {
                  const total = group.items.length;
                  const filled = group.items.filter((item) => item.isChecked).length;
                  const approved = group.items.filter((item) => item.approvalStatus === "approved").length;
                  const isOpen = openDivision === group.key;

                  return (
                    <section
                      key={group.key}
                      className="overflow-hidden rounded-xl border border-[#e9e5de] bg-[#fdfcfb]"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenDivision((current) => (current === group.key ? null : group.key))}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-[#f7f4ee] sm:px-4"
                        aria-expanded={isOpen}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <ChevronDown
                            className={cn(
                              "h-4 w-4 shrink-0 text-[#6b7078] transition-transform duration-200",
                              !isOpen && "-rotate-90",
                            )}
                            strokeWidth={2}
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-[13.5px] font-semibold leading-snug text-slateink">
                              {group.label}
                            </span>
                            <span className="mt-0.5 block text-[10.5px] text-[#8a8d95]">
                              {total} modul
                            </span>
                          </span>
                        </span>
                        <span className="hidden shrink-0 items-center gap-4 text-[11px] text-[#8a8d95] sm:flex">
                          <span>
                            Completed:{" "}
                            <span className="font-semibold text-[#5b6264]">
                              {filled} / {total}
                            </span>
                          </span>
                          <span>
                            Verified:{" "}
                            <span className="font-semibold text-[#5b6264]">
                              {approved} / {total}
                            </span>
                          </span>
                        </span>
                        <span className="shrink-0 text-[11px] font-semibold text-[#5b6264] sm:hidden">
                          {filled} / {total}
                        </span>
                      </button>

                      {isOpen ? (
                        <div className="border-t border-[#efebe4] bg-white px-3.5 pb-4 pt-3 sm:px-4">
                          <p className="mb-3 text-[10.5px] text-[#8a8d95] sm:hidden">
                            Completed: <span className="font-semibold text-[#5b6264]">{filled} / {total}</span> · Verified:{" "}
                            <span className="font-semibold text-[#5b6264]">{approved} / {total}</span>
                          </p>
                          <ul className="grid gap-x-8 gap-y-3 md:grid-cols-2">
                            {group.items.map((item) => {
                              const badge = STATUS_BADGE[item.approvalStatus];
                              return (
                                <li key={item.moduleId} className="flex items-start gap-3">
                                  <ModuleCheck checked={item.isChecked} />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                      <Link
                                        href={checklistHref}
                                        className="text-[13.5px] font-medium leading-snug text-[#4b5563] transition-colors hover:text-forest"
                                      >
                                        {item.title}
                                      </Link>
                                      {badge ? (
                                        <span
                                          className={cn(
                                            "inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-[3px] text-[10px] font-semibold leading-none",
                                            badge.className,
                                          )}
                                        >
                                          {badge.label}
                                        </span>
                                      ) : null}
                                    </div>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ) : null}
                    </section>
                  );
                })}
              </div>
            </>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#f1ede7] pt-4">
            <p className="text-[11px] leading-relaxed text-[#8a8d95]">
              Centang modul dan tulis catatan belajar di halaman checklist. Perubahan tersimpan otomatis.
            </p>
            <Link
              href={checklistHref}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest-soft px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-[#d3eadc]"
            >
              Buka Checklist
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
            </Link>
          </div>
        </div>
      ) : null}
    </section>
  );
}
