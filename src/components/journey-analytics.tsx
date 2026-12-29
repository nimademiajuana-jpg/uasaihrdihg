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
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { InitialsAvatar, StatusPill } from "@/components/ui";
import {
  ACCOUNT_OPTIONS,
  COMPLETION_OPTIONS,
  GROUP_OPTIONS,
  SORT_OPTIONS,
  accountFilterLabel,
  completionFilterLabel,
  durationDays,
  durationLabel,
  filterAnalyticsRows,
  groupByLabel,
  groupRows,
  learningProgressLabel,
  secondaryGroupBy,
  sortAnalyticsRows,
  sortByLabel,
  type AccountFilter,
  type CompletionFilter,
  type GroupBy,
  type GroupBucket,
  type ReportRow,
  type SortBy,
} from "@/lib/analytics";
import { DEPARTMENT_LABELS, ROLE_LABELS } from "@/lib/constants";
import { cn, formatDate, formatDateTime, percent } from "@/lib/format";
import type { LearningStage, ManagedUser } from "@/lib/types";

const BAR_COLORS = ["#1e6b44", "#397058", "#c7a35a", "#d68b3a", "#6d7fa3", "#4c8a6d", "#b7791f", "#64748b"];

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

  const [completionFilter, setCompletionFilter] = useState<CompletionFilter>("all");
  const [accountFilter, setAccountFilter] = useState<AccountFilter>("all");
  const [groupBy, setGroupBy] = useState<GroupBy>("completion");
  const [sortBy, setSortBy] = useState<SortBy>("lastActiveDesc");
  const [drillPrimary, setDrillPrimary] = useState<string | null>(null);
  const [drillSecondary, setDrillSecondary] = useState<string | null>(null);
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

  const filteredRows = useMemo(
    () => filterAnalyticsRows(traineeRows, completionFilter, accountFilter),
    [traineeRows, completionFilter, accountFilter],
  );

  const secondaryDim = secondaryGroupBy(groupBy);

  const primaryGroups = useMemo(
    () =>
      groupRows(filteredRows, groupBy).map((group) => ({
        ...group,
        rows: sortAnalyticsRows(group.rows, sortBy),
      })),
    [filteredRows, groupBy, sortBy],
  );

  const focusPrimaryGroup = drillPrimary
    ? primaryGroups.find((group) => group.key === drillPrimary) ?? null
    : null;

  const focusSecondaryGroups = useMemo(() => {
    if (!focusPrimaryGroup) return [];
    return groupRows(focusPrimaryGroup.rows, secondaryDim).map((group) => ({
      ...group,
      rows: sortAnalyticsRows(group.rows, sortBy),
    }));
  }, [focusPrimaryGroup, secondaryDim, sortBy]);

  const focusSecondaryGroup = drillSecondary
    ? focusSecondaryGroups.find((group) => group.key === drillSecondary) ?? null
    : null;

  const explorerGroups: ExplorerGroup[] = useMemo(() => {
    let groups = primaryGroups;
    if (drillPrimary) groups = groups.filter((group) => group.key === drillPrimary);
    return groups.map((group) => {
      let subgroups = groupRows(group.rows, secondaryDim).map((subgroup) => ({
        ...subgroup,
        rows: sortAnalyticsRows(subgroup.rows, sortBy),
      }));
      if (drillPrimary && drillSecondary) {
        subgroups = subgroups.filter((subgroup) => subgroup.key === drillSecondary);
      }
      return { ...group, subgroups, rows: sortAnalyticsRows(group.rows, sortBy) };
    });
  }, [primaryGroups, drillPrimary, drillSecondary, secondaryDim, sortBy]);

  const chartBars = useMemo(() => {
    if (!drillPrimary) {
      return primaryGroups.map((group) => ({ key: group.key, label: group.label, count: group.rows.length }));
    }
    if (!drillSecondary) {
      return focusSecondaryGroups.map((group) => ({ key: group.key, label: group.label, count: group.rows.length }));
    }
    if (focusSecondaryGroup) {
      return [{ key: focusSecondaryGroup.key, label: focusSecondaryGroup.label, count: focusSecondaryGroup.rows.length }];
    }
    return [];
  }, [drillPrimary, drillSecondary, primaryGroups, focusSecondaryGroups, focusSecondaryGroup]);

  const chartTitle = !drillPrimary
    ? `Grafik per ${groupByLabel(groupBy)}`
    : !drillSecondary
      ? `${focusPrimaryGroup?.label ?? "Kelompok"} per ${groupByLabel(secondaryDim)}`
      : `${focusPrimaryGroup?.label ?? ""} › ${focusSecondaryGroup?.label ?? ""}`;

  const chartHint = !drillPrimary
    ? "Klik salah satu batang untuk melihat rincian yang lebih spesifik."
    : !drillSecondary
      ? `Klik batang untuk memfokuskan ${groupByLabel(secondaryDim)} tertentu.`
      : "Fokus spesifik aktif. Klik batang untuk kembali ke semua trainee.";

  const chartMax = Math.max(1, ...chartBars.map((bar) => bar.count));
  const doneCount = filteredRows.filter((row) => row.completed).length;
  const activeCount = filteredRows.filter((row) => row.isActive).length;
  const isDrilling = drillPrimary !== null;

  function resetFocus() {
    setDrillPrimary(null);
    setDrillSecondary(null);
  }

  function handleGroupByChange(value: GroupBy) {
    setGroupBy(value);
    resetFocus();
    setCollapsedPrimary(new Set());
    setCollapsedSecondary(new Set());
  }

  function handleCompletionChange(value: CompletionFilter) {
    setCompletionFilter(value);
    resetFocus();
  }

  function handleAccountChange(value: AccountFilter) {
    setAccountFilter(value);
    resetFocus();
  }

  function resetAll() {
    setCompletionFilter("all");
    setAccountFilter("all");
    setGroupBy("completion");
    setSortBy("lastActiveDesc");
    resetFocus();
    setCollapsedPrimary(new Set());
    setCollapsedSecondary(new Set());
    setExportError(null);
  }

  function handleBarClick(key: string) {
    if (!drillPrimary) {
      setDrillPrimary(key);
      setDrillSecondary(null);
      setCollapsedPrimary((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
      return;
    }
    if (!drillSecondary) {
      setDrillSecondary(key);
      setCollapsedPrimary((prev) => {
        const next = new Set(prev);
        next.delete(drillPrimary);
        return next;
      });
      setCollapsedSecondary((prev) => {
        const next = new Set(prev);
        next.delete(`${drillPrimary}::${key}`);
        return next;
      });
      return;
    }
    resetFocus();
  }

  function focusPrimary(key: string) {
    setDrillPrimary(key);
    setDrillSecondary(null);
    setCollapsedPrimary((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }

  function focusSecondary(primaryKey: string, secondaryKey: string) {
    setDrillPrimary(primaryKey);
    setDrillSecondary(secondaryKey);
    setCollapsedPrimary((prev) => {
      const next = new Set(prev);
      next.delete(primaryKey);
      return next;
    });
    setCollapsedSecondary((prev) => {
      const next = new Set(prev);
      next.delete(`${primaryKey}::${secondaryKey}`);
      return next;
    });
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
      const filterSummary = `${completionFilterLabel(completionFilter)} · ${accountFilterLabel(accountFilter)} · ${sortByLabel(sortBy)}`;
      const groupSummary = drillPrimary
        ? `${groupByLabel(groupBy)}: ${focusPrimaryGroup?.label ?? drillPrimary}${
            drillSecondary
              ? ` › ${groupByLabel(secondaryDim)}: ${focusSecondaryGroup?.label ?? drillSecondary}`
              : ` › ${groupByLabel(secondaryDim)}`
          }`
        : groupByLabel(groupBy);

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
      const filename = match?.[1] ?? `ruang-tinjauan.${format}`;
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
      aria-labelledby="journey-chart-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-4 pt-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest-soft text-forest">
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.9} />
            </span>
            <h3 id="journey-chart-title" className="text-[16px] font-semibold text-slateink sm:text-[17px]">
              Sebaran Learning Journey
            </h3>
          </div>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#7b7f85]">
            Grafik berubah dari umum ke spesifik mengikuti filter dan fokus yang dipilih. Data yang sama tampil sebagai
            folder yang bisa disembunyikan di bagian Rincian Data.
          </p>
        </div>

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
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", exportOpen && "rotate-180")} strokeWidth={2} />
          </button>
          {exportOpen ? (
            <div
              role="menu"
              className="absolute right-0 top-11 z-30 w-56 overflow-hidden rounded-xl border border-[#e4e0d8] bg-white p-1.5 shadow-xl shadow-black/10"
            >
              <p className="px-2.5 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8a8d95]">
                Ekspor data terfilter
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
      </div>

      {exportError ? (
        <div className="mx-5 mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
          <p className="flex-1">{exportError}</p>
        </div>
      ) : null}

      <div className="grid gap-5 border-t border-[#ece8e1] px-5 py-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.85fr)]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#7b7f85]">
            <button
              type="button"
              onClick={resetFocus}
              disabled={!isDrilling}
              className={cn(
                "rounded-full px-2 py-0.5 transition-colors",
                isDrilling ? "text-forest hover:bg-forest-soft" : "cursor-default text-slateink",
              )}
            >
              Semua Trainee
            </button>
            {drillPrimary ? (
              <>
                <ChevronRight className="h-3 w-3 text-[#b3b6bb]" strokeWidth={2} />
                <button
                  type="button"
                  onClick={() => setDrillSecondary(null)}
                  className={cn(
                    "rounded-full px-2 py-0.5 transition-colors",
                    drillSecondary ? "text-forest hover:bg-forest-soft" : "cursor-default text-slateink",
                  )}
                >
                  {focusPrimaryGroup?.label ?? "Kelompok"}
                </button>
              </>
            ) : null}
            {drillSecondary ? (
              <>
                <ChevronRight className="h-3 w-3 text-[#b3b6bb]" strokeWidth={2} />
                <span className="rounded-full bg-forest-soft px-2 py-0.5 text-forest">
                  {focusSecondaryGroup?.label ?? "Fokus"}
                </span>
              </>
            ) : null}
          </div>

          <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-slateink">{chartTitle}</h4>
              <p className="mt-0.5 text-[11px] text-[#7b7f85]">{chartHint}</p>
            </div>
            {isDrilling ? (
              <button
                type="button"
                onClick={resetFocus}
                className="inline-flex items-center gap-1 rounded-full border border-[#ddd7cc] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#5b6264] transition-colors hover:bg-[#f7f6f2]"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={2} />
                Reset fokus
              </button>
            ) : null}
          </div>

          <div className="mt-4 space-y-3">
            {chartBars.length === 0 ? (
              <div className="flex h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-[#ddd7cc] bg-[#fbfaf8] px-4 text-center">
                <p className="text-sm font-semibold text-slateink">Tidak ada trainee pada filter ini</p>
                <p className="mt-1 text-xs text-[#7b7f85]">Ubah filter di panel sebelah atau reset filter.</p>
              </div>
            ) : (
              chartBars.map((bar, index) => {
                const widthPct = Math.max(3, Math.round((bar.count / chartMax) * 100));
                const sharePct = percent(bar.count, Math.max(1, drillPrimary ? (drillSecondary ? bar.count : focusPrimaryGroup?.rows.length ?? 0) : filteredRows.length));
                return (
                  <button
                    key={bar.key}
                    type="button"
                    onClick={() => handleBarClick(bar.key)}
                    title={
                      !drillPrimary
                        ? `Lihat rincian ${bar.label}`
                        : !drillSecondary
                          ? `Fokus ke ${bar.label}`
                          : "Kembali ke semua trainee"
                    }
                    className="group block w-full rounded-lg px-1 py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30"
                  >
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="truncate font-semibold text-slateink group-hover:text-forest">{bar.label}</span>
                      <span className="shrink-0 font-semibold text-[#5b6264]">
                        {bar.count}
                        <span className="ml-1 text-[10px] font-normal text-[#8a8d95]">
                          {drillPrimary && drillSecondary ? "trainee" : `· ${sharePct}%`}
                        </span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#edf0eb]">
                      <div
                        className="h-full rounded-full transition-all duration-300 group-hover:brightness-105"
                        style={{ width: `${widthPct}%`, backgroundColor: BAR_COLORS[index % BAR_COLORS.length] }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {drillPrimary && !drillSecondary && focusPrimaryGroup ? (
            <p className="mt-4 text-[11px] text-[#7b7f85]">
              Menampilkan {focusPrimaryGroup.rows.length} trainee pada kelompok{" "}
              <span className="font-semibold text-slateink">{focusPrimaryGroup.label}</span>, dipecah per{" "}
              {groupByLabel(secondaryDim).toLowerCase()}.
            </p>
          ) : null}
        </div>

        <aside className="h-fit rounded-xl border border-[#e4e0d8] bg-[#f7f6f2]/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-forest" strokeWidth={2} />
              <h4 className="text-xs font-semibold text-slateink">Filter &amp; Pengelompokan</h4>
            </div>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-forest hover:underline"
            >
              <RotateCcw className="h-3 w-3" strokeWidth={2} />
              Reset
            </button>
          </div>

          <div className="mt-3.5 space-y-3">
            <div>
              <label htmlFor="analytics-completion" className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85]">
                Status Learning Journey
              </label>
              <select
                id="analytics-completion"
                value={completionFilter}
                onChange={(event) => handleCompletionChange(event.target.value as CompletionFilter)}
                className={SELECT_CLASS}
              >
                {COMPLETION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="analytics-account" className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85]">
                Status Akun
              </label>
              <select
                id="analytics-account"
                value={accountFilter}
                onChange={(event) => handleAccountChange(event.target.value as AccountFilter)}
                className={SELECT_CLASS}
              >
                {ACCOUNT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="analytics-group" className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85]">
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
            <div>
              <label htmlFor="analytics-sort" className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7b7f85]">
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

          <div className="mt-4 rounded-lg border border-[#e4e0d8] bg-white px-3 py-2.5 text-[11px] leading-relaxed text-[#5b6264]">
            <p>
              Menampilkan <span className="font-semibold text-slateink">{filteredRows.length}</span> dari{" "}
              <span className="font-semibold text-slateink">{traineeRows.length}</span> trainee.
            </p>
            <p className="mt-1 text-[10px] text-[#7b7f85]">
              Sudah menyelesaikan {doneCount} · Belum {filteredRows.length - doneCount} · Akun aktif {activeCount}
            </p>
          </div>
        </aside>
      </div>

      <div className="border-t border-[#ece8e1] px-5 py-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-slateink">Rincian Data</h4>
            <p className="mt-0.5 text-xs leading-relaxed text-[#7b7f85]">
              Setiap kelompok dan subkelompok dapat disembunyikan seperti folder di file explorer. Ekspor di pojok kanan
              atas mengikuti filter, fokus, dan kelompok yang sedang tampil.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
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

        <div className="mt-3 overflow-hidden rounded-xl border border-[#e4e0d8]">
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
              Tidak ada data untuk ditampilkan pada filter ini.
            </div>
          ) : (
            explorerGroups.map((group) => {
              const primaryCollapsed = collapsedPrimary.has(group.key);
              const primaryShare = percent(group.rows.length, Math.max(1, filteredRows.length));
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
                      {!drillPrimary ? (
                        <span className="shrink-0 text-[10px] text-[#8a8d95]">{primaryShare}%</span>
                      ) : null}
                    </button>
                    {!drillPrimary ? (
                      <button
                        type="button"
                        onClick={() => focusPrimary(group.key)}
                        className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold text-forest transition-colors hover:bg-forest-soft"
                      >
                        Fokus
                      </button>
                    ) : null}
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
                              {!drillSecondary ? (
                                <button
                                  type="button"
                                  onClick={() => focusSecondary(group.key, subgroup.key)}
                                  className="shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold text-forest transition-colors hover:bg-forest-soft"
                                >
                                  Fokus
                                </button>
                              ) : null}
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
    </section>
  );
}
