"use client";

import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  Loader2,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { InitialsAvatar, StatusPill } from "@/components/ui";
import {
  GROUP_OPTIONS,
  SORT_OPTIONS,
  durationDays,
  durationLabel,
  groupByLabel,
  groupRows,
  learningProgressLabel,
  secondaryGroupBy,
  sortAnalyticsRows,
  sortByLabel,
  type GroupBucket,
  type GroupBy,
  type ReportRow,
  type SortBy,
} from "@/lib/analytics";
import { DEPARTMENT_LABELS, ROLE_LABELS } from "@/lib/constants";
import { cn, formatDate, formatDateTime, percent } from "@/lib/format";
import type { LearningStage, ManagedUser } from "@/lib/types";

const STAGE_TONE: Record<LearningStage, "neutral" | "success" | "warning" | "danger" | "info"> = {
  selesai: "success",
  menunggu_gm: "info",
  menunggu_hrd: "warning",
  belum_konfirmasi: "neutral",
  belum_mulai: "neutral",
  nonaktif: "neutral",
};

const SELECT_CLASS =
  "h-9 w-full rounded-lg border border-[#ddd7cc] bg-white px-2.5 text-xs font-semibold text-slateink focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15";

interface ExplorerSubgroup extends GroupBucket {
  rows: ManagedUser[];
}

interface ExplorerGroup extends GroupBucket {
  subgroups: ExplorerSubgroup[];
  rows: ManagedUser[];
}

function reportRowFor(row: ManagedUser, groupLabel: string, subgroupLabel: string): ReportRow {
  const days = durationDays(row);
  return {
    group: groupLabel,
    subgroup: subgroupLabel,
    name: row.fullName,
    username: row.username ?? "",
    email: row.email ?? "",
    role: ROLE_LABELS[row.role] ?? row.role,
    department: row.department ? DEPARTMENT_LABELS[row.department] ?? row.department : "—",
    cohort: row.cohort ?? "",
    accountStatus: row.isActive ? "Aktif" : "Nonaktif",
    learningStatus: row.learningStageLabel || "—",
    lastActive: formatDateTime(row.lastActiveAt),
    trainingStart: row.trainingStartDate ? formatDate(row.trainingStartDate) : "—",
    trainingEnd: row.trainingEndDate ? formatDate(row.trainingEndDate) : "—",
    duration: durationLabel(days),
    progress: learningProgressLabel(row),
    aiScore: row.aiScore !== null ? `${row.aiScore}%` : "—",
    aiSummary: row.aiSummary ?? "",
  };
}

export function JourneyAnalytics({
  accounts,
  onOpenAccount,
}: {
  accounts: ManagedUser[];
  onOpenAccount?: (id: number) => void;
}) {
  const traineeRows = useMemo(() => accounts.filter((account) => account.isTrainee), [accounts]);

  const [open, setOpen] = useState(false);
  const [groupBy, setGroupBy] = useState<GroupBy>("completion");
  const [sortBy, setSortBy] = useState<SortBy>("lastActiveDesc");
  const [collapsedPrimary, setCollapsedPrimary] = useState<Set<string>>(new Set());
  const [collapsedSecondary, setCollapsedSecondary] = useState<Set<string>>(new Set());
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "xlsx" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const exportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!exportOpen) return;
    const handlePointer = (event: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(event.target as Node)) {
        setExportOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExportOpen(false);
    };
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [exportOpen]);

  const secondaryDim = secondaryGroupBy(groupBy);

  const primaryGroups = useMemo(
    () =>
      groupRows(traineeRows, groupBy).map((group) => ({
        ...group,
        rows: sortAnalyticsRows(group.rows, sortBy),
      })),
    [traineeRows, groupBy, sortBy],
  );

  const explorerGroups: ExplorerGroup[] = useMemo(
    () =>
      primaryGroups.map((group) => ({
        ...group,
        subgroups: groupRows(group.rows, secondaryDim).map((subgroup) => ({
          ...subgroup,
          rows: sortAnalyticsRows(subgroup.rows, sortBy),
        })),
      })),
    [primaryGroups, secondaryDim, sortBy],
  );

  const doneCount = traineeRows.filter((row) => row.completed).length;
  const activeCount = traineeRows.filter((row) => row.isActive).length;

  function handleGroupByChange(value: GroupBy) {
    setGroupBy(value);
    setCollapsedPrimary(new Set());
    setCollapsedSecondary(new Set());
  }

  function togglePrimary(key: string) {
    setCollapsedPrimary((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleSecondary(primaryKey: string, secondaryKey: string) {
    const composite = `${primaryKey}::${secondaryKey}`;
    setCollapsedSecondary((prev) => {
      const next = new Set(prev);
      if (next.has(composite)) next.delete(composite);
      else next.add(composite);
      return next;
    });
  }

  function expandAll() {
    setCollapsedPrimary(new Set());
    setCollapsedSecondary(new Set());
  }

  function collapseAll() {
    setCollapsedPrimary(new Set(explorerGroups.map((group) => group.key)));
    setCollapsedSecondary(
      new Set(
        explorerGroups.flatMap((group) =>
          group.subgroups.map((subgroup) => `${group.key}::${subgroup.key}`),
        ),
      ),
    );
  }

  async function handleExport(format: "pdf" | "xlsx") {
    setExportOpen(false);
    setExportError(null);
    setExporting(format);
    try {
      const rows: ReportRow[] = [];
      for (const group of explorerGroups) {
        for (const subgroup of group.subgroups) {
          for (const row of subgroup.rows) {
            rows.push(reportRowFor(row, group.label, subgroup.label));
          }
        }
      }
      const filterSummary = `Semua trainee · ${sortByLabel(sortBy)}`;
      const groupSummary = groupByLabel(groupBy);

      const response = await fetch("/api/export/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format, filterSummary, groupSummary, rows }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Ekspor gagal diproses.");
      }
      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match?.[1] ?? `rincian-data.${format}`;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "Ekspor gagal diproses.");
    } finally {
      setExporting(null);
    }
  }

  return (
    <section
      className="rounded-2xl border border-[#e4e0d8] bg-white shadow-[0_1px_3px_rgba(30,41,59,0.04)]"
      aria-labelledby="rincian-data-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-forest">Ringkasan</p>
          <h3
            id="rincian-data-title"
            className="mt-0.5 flex items-center gap-2 text-[16px] font-semibold text-slateink sm:text-[17px]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-forest-soft text-forest">
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.9} />
            </span>
            Rincian Data
          </h3>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#7b7f85]">
            Rekap seluruh trainee dalam folder yang dapat dibuka atau ditutup. Klik detail untuk melihat akun terkait.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div ref={exportRef} className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((prev) => !prev)}
              disabled={exporting !== null}
              aria-haspopup="menu"
              aria-expanded={exportOpen}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#185a39] disabled:opacity-60"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
              ) : (
                <Download className="h-3.5 w-3.5" strokeWidth={2} />
              )}
              Ekspor
              <ChevronDown
                className={cn("h-3.5 w-3.5 transition-transform", exportOpen && "rotate-180")}
                strokeWidth={2}
              />
            </button>
            {exportOpen ? (
              <div
                role="menu"
                className="absolute right-0 top-11 z-30 w-56 overflow-hidden rounded-xl border border-[#e4e0d8] bg-white p-1.5 shadow-xl shadow-black/10"
              >
                <p className="px-2.5 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a8d95]">
                  Ekspor rincian data
                </p>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleExport("pdf")}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slateink transition-colors hover:bg-[#f7f6f2]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-50 text-red-600">
                    <FileText className="h-3.5 w-3.5" strokeWidth={1.9} />
                  </span>
                  <span>
                    Ekspor PDF
                    <span className="block text-[10px] font-normal text-[#7b7f85]">Laporan siap cetak (A4 landscape)</span>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleExport("xlsx")}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slateink transition-colors hover:bg-[#f7f6f2]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest-soft text-forest">
                    <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.9} />
                  </span>
                  <span>
                    Ekspor Excel
                    <span className="block text-[10px] font-normal text-[#7b7f85]">File .xlsx dengan filter otomatis</span>
                  </span>
                </button>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-controls="rincian-data-body"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#ddd7cc] bg-white px-3.5 py-2 text-xs font-semibold text-slateink transition-colors hover:bg-[#f7f6f2]"
          >
            {open ? "Tutup" : "Buka"}
            <ChevronDown
              className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")}
              strokeWidth={2}
            />
          </button>
        </div>
      </div>

      {exportError ? (
        <div className="mx-5 mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
          <p className="flex-1">{exportError}</p>
        </div>
      ) : null}

      {open ? (
        <div id="rincian-data-body" className="border-t border-[#ece8e1] px-5 py-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-52">
                <label
                  htmlFor="analytics-group"
                  className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85]"
                >
                  Kelompokkan Berdasarkan
                </label>
                <select
                  id="analytics-group"
                  value={groupBy}
                  onChange={(event) => handleGroupByChange(event.target.value as GroupBy)}
                  className={SELECT_CLASS}
                >
                  {GROUP_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-52">
                <label
                  htmlFor="analytics-sort"
                  className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85]"
                >
                  Urutkan
                </label>
                <select
                  id="analytics-sort"
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value as SortBy)}
                  className={SELECT_CLASS}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-[#f7f6f2] px-2.5 py-1 text-[11px] font-semibold text-[#5b6264] ring-1 ring-inset ring-[#e4e0d8]">
                {traineeRows.length} trainee
              </span>
              <button
                type="button"
                onClick={expandAll}
                className="rounded-full border border-[#ddd7cc] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#5b6264] transition-colors hover:bg-[#f7f6f2]"
              >
                Buka semua
              </button>
              <button
                type="button"
                onClick={collapseAll}
                disabled={explorerGroups.length === 0}
                className="rounded-full border border-[#ddd7cc] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#5b6264] transition-colors hover:bg-[#f7f6f2] disabled:opacity-50"
              >
                Tutup semua
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#e4e0d8] bg-[#fbfaf8] px-4 py-2.5 text-[11px] leading-relaxed text-[#5b6264]">
            Menampilkan <span className="font-semibold text-slateink">{traineeRows.length}</span> trainee ·{" "}
            Sudah menyelesaikan <span className="font-semibold text-slateink">{doneCount}</span> · Belum{" "}
            <span className="font-semibold text-slateink">{traineeRows.length - doneCount}</span> · Akun aktif{" "}
            <span className="font-semibold text-slateink">{activeCount}</span>
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-[#e4e0d8]">
            <div className="hidden items-center gap-3 bg-[#f7f6f2] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#7b7f85] sm:grid sm:grid-cols-[minmax(0,1.55fr)_minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,0.95fr)_52px_66px]">
              <span>Nama &amp; Kredensial</span>
              <span>Role &amp; Departemen</span>
              <span>Status</span>
              <span>Terakhir Aktif</span>
              <span>AI</span>
              <span className="text-right">Aksi</span>
            </div>

            {explorerGroups.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#7b7f85]">
                Belum ada data trainee untuk ditampilkan.
              </div>
            ) : (
              explorerGroups.map((group) => {
                const primaryCollapsed = collapsedPrimary.has(group.key);
                const primaryShare = percent(group.rows.length, Math.max(1, traineeRows.length));
                return (
                  <div key={group.key} className="border-b border-[#ece8e1] last:border-b-0">
                    <div className="flex items-center gap-1 bg-[#f7f6f2]/70 px-2 py-1.5">
                      <button
                        type="button"
                        onClick={() => togglePrimary(group.key)}
                        aria-expanded={!primaryCollapsed}
                        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/25"
                      >
                        <ChevronRight
                          className={cn("h-4 w-4 shrink-0 text-[#7b7f85] transition-transform", !primaryCollapsed && "rotate-90")}
                          strokeWidth={2}
                        />
                        {primaryCollapsed ? (
                          <Folder className="h-4 w-4 shrink-0 text-[#c7a35a]" strokeWidth={1.8} />
                        ) : (
                          <FolderOpen className="h-4 w-4 shrink-0 text-[#c7a35a]" strokeWidth={1.8} />
                        )}
                        <span className="truncate text-xs font-semibold text-slateink">{group.label}</span>
                        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5b6264] ring-1 ring-inset ring-[#e4e0d8]">
                          {group.rows.length}
                        </span>
                        <span className="shrink-0 text-[10px] text-[#8a8d95]">{primaryShare}%</span>
                      </button>
                    </div>

                    {!primaryCollapsed ? (
                      <div>
                        {group.subgroups.map((subgroup) => {
                          const composite = `${group.key}::${subgroup.key}`;
                          const secondaryCollapsed = collapsedSecondary.has(composite);
                          return (
                            <div key={subgroup.key} className="border-t border-[#f0ede7]">
                              <div className="flex items-center gap-1 bg-[#fbfaf8] py-1.5 pl-6 pr-2 sm:pl-9">
                                <button
                                  type="button"
                                  onClick={() => toggleSecondary(group.key, subgroup.key)}
                                  aria-expanded={!secondaryCollapsed}
                                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/25"
                                >
                                  <ChevronRight
                                    className={cn(
                                      "h-3.5 w-3.5 shrink-0 text-[#9a9da2] transition-transform",
                                      !secondaryCollapsed && "rotate-90",
                                    )}
                                    strokeWidth={2}
                                  />
                                  {secondaryCollapsed ? (
                                    <Folder className="h-3.5 w-3.5 shrink-0 text-[#8a8d95]" strokeWidth={1.8} />
                                  ) : (
                                    <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#8a8d95]" strokeWidth={1.8} />
                                  )}
                                  <span className="truncate text-[11px] font-semibold text-[#4b5563]">{subgroup.label}</span>
                                  <span className="shrink-0 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#7b7f85] ring-1 ring-inset ring-[#e4e0d8]">
                                    {subgroup.rows.length}
                                  </span>
                                </button>
                              </div>

                              {!secondaryCollapsed
                                ? subgroup.rows.map((row) => (
                                    <div
                                      key={row.id}
                                      className="grid grid-cols-1 gap-2 border-t border-[#f3f1ec] px-3 py-2.5 text-xs transition-colors hover:bg-[#f7f6f2]/60 sm:grid-cols-[minmax(0,1.55fr)_minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,0.95fr)_52px_66px] sm:items-center sm:gap-3 sm:pl-9"
                                    >
                                      <div className="flex min-w-0 items-center gap-2.5">
                                        <InitialsAvatar name={row.fullName} photoUrl={row.photoUrl} size="sm" />
                                        <div className="min-w-0">
                                          <p className="truncate text-xs font-semibold text-slateink">{row.fullName}</p>
                                          <p className="truncate text-[10px] text-[#7b7f85]">
                                            <span className="font-mono">{row.username ?? "—"}</span>
                                            {row.email ? ` · ${row.email}` : ""}
                                          </p>
                                        </div>
                                      </div>
                                      <div className="min-w-0">
                                        <p className="truncate text-[11px] font-semibold text-[#4b5563]">
                                          {ROLE_LABELS[row.role] ?? row.role}
                                        </p>
                                        <p className="truncate text-[10px] text-[#7b7f85]">
                                          {row.department ? DEPARTMENT_LABELS[row.department] ?? row.department : "—"}
                                          {row.cohort ? ` · ${row.cohort}` : ""}
                                        </p>
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1">
                                        <StatusPill tone={row.isActive ? "success" : "neutral"} className="px-2 py-0.5 text-[10px]">
                                          {row.isActive ? "Aktif" : "Nonaktif"}
                                        </StatusPill>
                                        {row.learningStage ? (
                                          <StatusPill tone={STAGE_TONE[row.learningStage]} className="px-2 py-0.5 text-[10px]" dot={false}>
                                            {row.learningStageLabel}
                                          </StatusPill>
                                        ) : null}
                                      </div>
                                      <p className="whitespace-nowrap text-[11px] text-[#5b6264]">
                                        <span className="mr-1 text-[10px] text-[#8a8d95] sm:hidden">Aktif:</span>
                                        {formatDateTime(row.lastActiveAt)}
                                      </p>
                                      <p className="text-[11px] font-semibold text-slateink">
                                        <span className="mr-1 font-normal text-[#8a8d95] sm:hidden">AI:</span>
                                        {row.aiScore !== null ? `${row.aiScore}%` : "—"}
                                      </p>
                                      <div className="sm:text-right">
                                        <button
                                          type="button"
                                          onClick={() => onOpenAccount?.(row.id)}
                                          className="rounded-full border border-[#ddd7cc] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#414854] transition-colors hover:bg-[#f7f6f2]"
                                        >
                                          Detail
                                        </button>
                                      </div>
                                    </div>
                                  ))
                                : null}
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
