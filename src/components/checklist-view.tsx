"use client";

import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock3,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useExitGuard } from "@/components/exit-guard";
import { ApprovalBadge, ProgressBar, StatusPill } from "@/components/ui";
import { APPROVAL_LABELS } from "@/lib/constants";
import { groupModuleItemsByDivision } from "@/lib/divisions";
import { cn, formatDateTime, percent } from "@/lib/format";
import type { ApprovalStatus, TraineeModuleItem } from "@/lib/types";

type SaveState = "idle" | "pending" | "saving" | "saved" | "error";

interface LocalItem extends TraineeModuleItem {
  saveState: SaveState;
  saveError?: string;
}

interface SaveResponse {
  ok?: boolean;
  error?: string;
  approvalStatus?: ApprovalStatus;
  approvalNote?: string;
  approvedAt?: string | null;
  approvedByName?: string | null;
  autosavedAt?: string;
  approvalReset?: boolean;
}

const DEBOUNCE_MS = 650;
const GUARD_MESSAGE =
  "Perubahan checklist Anda belum selesai tersimpan otomatis. Tunggu indikator berubah menjadi “Tersimpan” sebelum meninggalkan halaman.";

function toLocal(items: TraineeModuleItem[]): LocalItem[] {
  return items.map((item) => ({ ...item, saveState: "idle" as SaveState }));
}

function ChecklistItemCard({
  item,
  index,
  finalized,
  onQueueChange,
  onRetryFailed,
}: {
  item: LocalItem;
  index: number;
  finalized: boolean;
  onQueueChange: (moduleId: number, next: { isChecked: boolean; notes: string }) => void;
  onRetryFailed: () => void;
}) {
  const wasReviewed = ["approved", "revision", "incomplete"].includes(item.approvalStatus);
  const reviewNote = item.approvalNote?.trim();

  return (
    <li
      className={cn(
        "card overflow-hidden transition-colors",
        item.approvalStatus === "revision" && "border-amber-200",
        item.approvalStatus === "incomplete" && "border-red-200",
        item.approvalStatus === "approved" && "border-ihg/20",
      )}
    >
      <div className="flex items-start gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
            item.approvalStatus === "approved"
              ? "bg-ihg text-white"
              : item.approvalStatus === "revision"
                ? "bg-amber-100 text-amber-800"
                : item.approvalStatus === "incomplete"
                  ? "bg-red-100 text-red-700"
                  : "bg-surface text-navy ring-1 ring-inset ring-line",
          )}
        >
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="text-sm font-bold leading-snug text-navy sm:text-[15px]">{item.title}</h2>
            <ApprovalBadge status={item.approvalStatus} />
          </div>
          {item.description ? (
            <p className="mt-1 text-xs leading-relaxed text-muted">{item.description}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-4 space-y-3 px-4 pb-4 sm:px-5 sm:pb-5">
        <label
          className={cn(
            "flex items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors",
            item.isChecked ? "border-[#c9cdd2] bg-[#f4f5f6]" : "border-line bg-surface/50",
            finalized ? "cursor-not-allowed opacity-80" : "cursor-pointer hover:border-[#aeb4bc]",
          )}
        >
          <input
            type="checkbox"
            checked={item.isChecked}
            disabled={finalized}
            onChange={(event) =>
              onQueueChange(item.moduleId, { isChecked: event.target.checked, notes: item.notes })
            }
            className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-line text-[#8a8d95] accent-[#8a8d95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8a8d95]/40 disabled:cursor-not-allowed"
          />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-ink">
              Saya telah mempelajari dan menerapkan modul ini
            </span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
              Centang setelah Anda memahami materi dan/atau mempraktikkannya di area kerja.
            </span>
          </span>
        </label>

        <div>
          <label htmlFor={`notes-${item.moduleId}`} className="label">
            Catatan belajar &amp; bukti penerapan <span className="font-normal normal-case tracking-normal">(opsional)</span>
          </label>
          <textarea
            id={`notes-${item.moduleId}`}
            value={item.notes}
            disabled={finalized}
            maxLength={2000}
            onChange={(event) =>
              onQueueChange(item.moduleId, { isChecked: item.isChecked, notes: event.target.value })
            }
            placeholder="Tuliskan pemahaman, observasi lapangan, atau praktik yang sudah Anda lakukan…"
            className="textarea"
            rows={3}
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted">
              {wasReviewed && !finalized ? (
                <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                  <CircleAlert className="h-3.5 w-3.5" strokeWidth={1.9} />
                  Mengubah item yang sudah ditinjau akan mereset status persetujuannya.
                </span>
              ) : (
                `${item.notes.length}/2000 karakter`
              )}
            </span>
            <SaveIndicator state={item.saveState} />
          </div>
          {item.saveState === "error" ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-relaxed text-red-700">
              <span>{item.saveError ?? "Gagal menyimpan perubahan."}</span>
              <button type="button" onClick={onRetryFailed} className="btn-secondary btn-sm">
                <RefreshCw className="h-3 w-3" strokeWidth={1.9} />
                Coba lagi
              </button>
            </div>
          ) : null}
        </div>

        {reviewNote ? (
          <div
            className={cn(
              "rounded-xl border px-3.5 py-3 text-xs leading-relaxed",
              item.approvalStatus === "approved"
                ? "border-ihg/20 bg-ihg-soft/70 text-ihg"
                : item.approvalStatus === "revision"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-red-200 bg-red-50 text-red-700",
            )}
          >
            <p className="flex items-center gap-1.5 font-semibold">
              {item.approvalStatus === "approved" ? (
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.9} />
              ) : item.approvalStatus === "revision" ? (
                <Clock3 className="h-3.5 w-3.5" strokeWidth={1.9} />
              ) : (
                <CircleAlert className="h-3.5 w-3.5" strokeWidth={1.9} />
              )}
              Catatan Supervisor · {APPROVAL_LABELS[item.approvalStatus]}
            </p>
            <p className="mt-1">{reviewNote}</p>
            <p className="mt-1.5 text-[11px] opacity-80">
              {item.approvedByName ?? "Supervisor Departemen"}
              {item.approvedAt ? ` · ${formatDateTime(item.approvedAt)}` : ""}
            </p>
          </div>
        ) : null}
      </div>
    </li>
  );
}

function SaveIndicator({ state, className }: { state: SaveState; className?: string }) {
  if (state === "pending" || state === "saving") {
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-600", className)}>
        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.9} />
        Menyimpan…
      </span>
    );
  }
  if (state === "error") {
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-semibold text-red-600", className)}>
        <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.9} />
        Gagal menyimpan
      </span>
    );
  }
  if (state === "saved") {
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-semibold text-ihg", className)}>
        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.9} />
        Tersimpan
      </span>
    );
  }
  return null;
}

export function ChecklistView({
  items: initialItems,
  finalized,
  scopeLabel,
}: {
  items: TraineeModuleItem[];
  finalized: boolean;
  scopeLabel: string;
}) {
  const [items, setItems] = useState<LocalItem[]>(() => toLocal(initialItems));
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(() => {
    const stamps = initialItems.map((item) => item.autosavedAt).filter(Boolean) as string[];
    return stamps.length > 0 ? stamps.sort().at(-1) ?? null : null;
  });
  const [openDivision, setOpenDivision] = useState<string | null>(null);

  const changesRef = useRef<Map<number, { isChecked: boolean; notes: string }>>(new Map());
  const seqRef = useRef<Map<number, number>>(new Map());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const itemsRef = useRef(items);
  const mountedRef = useRef(true);
  const flushRef = useRef<(keepalive: boolean) => void>(() => {});

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const scheduleFlush = useCallback((delay = DEBOUNCE_MS) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void flushRef.current(false);
    }, delay);
  }, []);

  const saveOne = useCallback(
    async (
      moduleId: number,
      payload: { isChecked: boolean; notes: string },
      seq: number,
      keepalive: boolean,
    ) => {
      try {
        const response = await fetch("/api/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ moduleId, isChecked: payload.isChecked, notes: payload.notes }),
          keepalive,
        });
        const data = (await response.json().catch(() => null)) as SaveResponse | null;
        if (!response.ok || !data?.ok) {
          throw new Error(data?.error ?? "Server tidak dapat menyimpan perubahan.");
        }
        const isLatest = seqRef.current.get(moduleId) === seq && !changesRef.current.has(moduleId);
        if (!isLatest) return;

        if (data.approvalReset) {
          setResetNotice(
            "Perubahan Anda pada item yang sudah ditinjau telah disimpan. Status tinjauan item tersebut direset dan akan ditinjau ulang oleh Supervisor Departemen.",
          );
        }
        if (data.autosavedAt) {
          setLastSavedAt((current) => (!current || data.autosavedAt! > current ? data.autosavedAt! : current));
        }
        if (!mountedRef.current) return;
        setItems((prev) =>
          prev.map((item) =>
            item.moduleId === moduleId
              ? {
                  ...item,
                  approvalStatus: data.approvalStatus ?? item.approvalStatus,
                  approvalNote: data.approvalNote ?? "",
                  approvedByName: data.approvedByName ?? null,
                  approvedAt: data.approvedAt ?? null,
                  autosavedAt: data.autosavedAt ?? item.autosavedAt,
                  saveState: "saved",
                  saveError: undefined,
                }
              : item,
          ),
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : "Gagal menyimpan perubahan.";
        const isLatest = seqRef.current.get(moduleId) === seq && !changesRef.current.has(moduleId);
        if (!isLatest) return;
        if (!mountedRef.current) return;
        setItems((prev) =>
          prev.map((item) =>
            item.moduleId === moduleId
              ? {
                  ...item,
                  approvedByName: item.approvedByName,
                  saveState: "error",
                  saveError: message,
                }
              : item,
          ),
        );
      }
    },
    [],
  );

  const flushAll = useCallback(
    (keepalive: boolean) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (finalized || changesRef.current.size === 0) return;
      const snapshot = Array.from(changesRef.current.entries());
      changesRef.current.clear();
      for (const [moduleId, payload] of snapshot) {
        const seq = seqRef.current.get(moduleId) ?? 0;
        if (mountedRef.current) {
          setItems((prev) =>
            prev.map((item) =>
              item.moduleId === moduleId ? { ...item, saveState: "saving", saveError: undefined } : item,
            ),
          );
        }
        void saveOne(moduleId, payload, seq, keepalive);
      }
    },
    [finalized, saveOne],
  );

  useEffect(() => {
    flushRef.current = flushAll;
  }, [flushAll]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Best-effort flush when tab ditutup / disembunyikan / komponen dilepas.
  useEffect(() => {
    const handlePageHide = () => flushRef.current(true);
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") flushRef.current(true);
    };
    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (changesRef.current.size > 0) flushRef.current(true);
    };
  }, []);

  const queueChange = useCallback(
    (moduleId: number, next: { isChecked: boolean; notes: string }) => {
      if (finalized) return;
      changesRef.current.set(moduleId, next);
      seqRef.current.set(moduleId, (seqRef.current.get(moduleId) ?? 0) + 1);
      setItems((prev) =>
        prev.map((item) =>
          item.moduleId === moduleId
            ? { ...item, isChecked: next.isChecked, notes: next.notes, saveState: "pending", saveError: undefined }
            : item,
        ),
      );
      scheduleFlush();
    },
    [finalized, scheduleFlush],
  );

  const retryFailed = useCallback(() => {
    let hasRetry = false;
    for (const item of itemsRef.current) {
      if (item.saveState !== "error") continue;
      hasRetry = true;
      changesRef.current.set(item.moduleId, { isChecked: item.isChecked, notes: item.notes });
      seqRef.current.set(item.moduleId, (seqRef.current.get(item.moduleId) ?? 0) + 1);
      setItems((prev) =>
        prev.map((entry) =>
          entry.moduleId === item.moduleId
            ? { ...entry, saveState: "pending", saveError: undefined }
            : entry,
        ),
      );
    }
    if (hasRetry) scheduleFlush(80);
  }, [scheduleFlush]);

  const savingCount = items.filter((item) => item.saveState === "pending" || item.saveState === "saving").length;
  const errorCount = items.filter((item) => item.saveState === "error").length;
  const savedCount = items.filter((item) => item.saveState === "saved").length;
  const dirty = savingCount > 0 || errorCount > 0;
  useExitGuard(dirty, GUARD_MESSAGE);

  const filled = items.filter((item) => item.isChecked).length;
  const total = items.length;
  const approved = items.filter((item) => item.approvalStatus === "approved").length;
  const revision = items.filter((item) => item.approvalStatus === "revision").length;
  const incomplete = items.filter((item) => item.approvalStatus === "incomplete").length;
  const pendingReview = items.filter((item) => item.approvalStatus === "submitted").length;

  const globalState: SaveState = savingCount > 0 ? "saving" : errorCount > 0 ? "error" : savedCount > 0 ? "saved" : "idle";

  const isDepartmentChecklist = items.length > 0 && items.every((item) => item.scope === "department");
  const divisionGroups = useMemo(
    () => (isDepartmentChecklist ? groupModuleItemsByDivision(items) : []),
    [isDepartmentChecklist, items],
  );
  const indexByModuleId = useMemo(
    () => new Map(items.map((item, index) => [item.moduleId, index])),
    [items],
  );

  return (
    <div className="space-y-5">
      {/* Ringkasan progres & status autosave */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="section-label mb-1.5">{scopeLabel}</p>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-3xl font-bold tracking-tight text-navy">{percent(filled, total)}%</span>
              <span className="text-sm text-muted">
                terisi · {filled} dari {total} item
              </span>
            </div>
            <div className="mt-3 max-w-md">
              <ProgressBar value={percent(filled, total)} tone="ihg" />
              <p className="mt-2 text-xs text-muted">
                Disetujui Supervisor: <span className="font-semibold text-ihg">{approved}</span> · Menunggu tinjauan:{" "}
                <span className="font-semibold text-ink">{pendingReview}</span> · Perlu revisi:{" "}
                <span className="font-semibold text-amber-700">{revision}</span> · Belum lengkap:{" "}
                <span className="font-semibold text-red-700">{incomplete}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div
              className={cn(
                "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold",
                globalState === "saving"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : globalState === "error"
                    ? "border-red-200 bg-red-50 text-red-700"
                    : globalState === "saved"
                      ? "border-ihg/20 bg-ihg-soft text-ihg"
                      : "border-line bg-surface text-muted",
              )}
              aria-live="polite"
            >
              {globalState === "saving" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.9} />
                  Menyimpan…
                </>
              ) : globalState === "error" ? (
                <>
                  <AlertCircle className="h-4 w-4" strokeWidth={1.9} />
                  Gagal menyimpan
                </>
              ) : globalState === "saved" ? (
                <>
                  <CheckCircle2 className="h-4 w-4" strokeWidth={1.9} />
                  Tersimpan otomatis
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" strokeWidth={1.8} />
                  Autosave aktif
                </>
              )}
            </div>
            {globalState === "error" ? (
              <button type="button" onClick={retryFailed} className="btn-secondary btn-sm">
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.9} />
                Coba lagi ({errorCount})
              </button>
            ) : lastSavedAt ? (
              <p className="text-[11px] text-muted">Penyimpanan terakhir: {formatDateTime(lastSavedAt)}</p>
            ) : (
              <p className="text-[11px] text-muted">Perubahan disimpan otomatis &lt; 1 detik setelah Anda berhenti mengetik.</p>
            )}
          </div>
        </div>

        {resetNotice ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
            <RotateCcw className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
            <p className="flex-1">{resetNotice}</p>
            <button
              type="button"
              onClick={() => setResetNotice(null)}
              className="shrink-0 font-semibold text-amber-900 underline-offset-2 hover:underline"
            >
              Tutup
            </button>
          </div>
        ) : null}

        {finalized ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-ihg/20 bg-ihg-soft px-3.5 py-3 text-xs leading-relaxed text-ihg">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
            <p>
              Penyelesaian akhir telah ditandatangani General Manager. Checklist ini terkunci dan tidak dapat diubah
              lagi.
            </p>
          </div>
        ) : null}
      </section>

      {/* Daftar item */}
      {isDepartmentChecklist && divisionGroups.length > 0 ? (
        <div>
          <p className="mb-3 text-xs leading-relaxed text-muted">
            Pilih divisi untuk membuka daftar modul yang sudah dikerjakan dan dipahami.
          </p>
          <div className="space-y-3">
            {divisionGroups.map((group) => {
              const groupTotal = group.items.length;
              const groupFilled = group.items.filter((item) => item.isChecked).length;
              const groupApproved = group.items.filter((item) => item.approvalStatus === "approved").length;
              const groupRevision = group.items.filter((item) => item.approvalStatus === "revision").length;
              const groupIncomplete = group.items.filter((item) => item.approvalStatus === "incomplete").length;
              const isOpen = openDivision === group.key;

              return (
                <section key={group.key} className="card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenDivision((current) => (current === group.key ? null : group.key))}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface/60 sm:px-5"
                    aria-expanded={isOpen}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-muted transition-transform duration-200",
                          !isOpen && "-rotate-90",
                        )}
                        strokeWidth={2}
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold leading-snug text-navy">
                          {group.label}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-muted">{groupTotal} modul</span>
                      </span>
                    </span>
                    <span className="hidden shrink-0 items-center gap-3 text-[11px] text-muted sm:flex">
                      <span>
                        Terisi:{" "}
                        <span className="font-semibold text-ink">
                          {groupFilled}/{groupTotal}
                        </span>
                      </span>
                      <span>
                        Approved:{" "}
                        <span className="font-semibold text-ink">
                          {groupApproved}/{groupTotal}
                        </span>
                      </span>
                      {groupRevision > 0 ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                          {groupRevision} revisi
                        </span>
                      ) : null}
                      {groupIncomplete > 0 ? (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">
                          {groupIncomplete} belum lengkap
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold text-ink sm:hidden">
                      {groupFilled}/{groupTotal}
                    </span>
                  </button>

                  {isOpen ? (
                    <div className="border-t border-line bg-surface/30 p-3.5 sm:p-4">
                      <p className="mb-3 text-[11px] text-muted sm:hidden">
                        Terisi {groupFilled}/{groupTotal} · Approved {groupApproved}/{groupTotal}
                        {groupRevision > 0 ? ` · ${groupRevision} revisi` : ""}
                        {groupIncomplete > 0 ? ` · ${groupIncomplete} belum lengkap` : ""}
                      </p>
                      <ol className="space-y-4">
                        {group.items.map((item) => (
                          <ChecklistItemCard
                            key={item.moduleId}
                            item={item}
                            index={indexByModuleId.get(item.moduleId) ?? 0}
                            finalized={finalized}
                            onQueueChange={queueChange}
                            onRetryFailed={retryFailed}
                          />
                        ))}
                      </ol>
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <ol className="space-y-4">
          {items.map((item, index) => (
            <ChecklistItemCard
              key={item.moduleId}
              item={item}
              index={index}
              finalized={finalized}
              onQueueChange={queueChange}
              onRetryFailed={retryFailed}
            />
          ))}
        </ol>
      )}

      {items.length === 0 ? (
        <div className="card flex items-start gap-3 p-5 text-sm text-muted">
          <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
          Belum ada modul aktif untuk bagian ini. Hubungi HRD properti Anda.
        </div>
      ) : null}

      {/* Status ringkas sticky di mobile */}
      <div className="no-print sticky bottom-3 z-10 sm:hidden">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
          <div className="flex items-center gap-2 text-xs font-semibold text-navy">
            <StatusPill tone={globalState === "error" ? "danger" : globalState === "saved" ? "success" : "neutral"} dot={false}>
              {approved}/{total} approved
            </StatusPill>
          </div>
          <div className="flex items-center gap-2">
            <SaveIndicator state={globalState === "idle" ? "idle" : globalState} />
            {errorCount > 0 ? (
              <button type="button" onClick={retryFailed} className="btn-secondary btn-sm">
                Coba lagi
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
