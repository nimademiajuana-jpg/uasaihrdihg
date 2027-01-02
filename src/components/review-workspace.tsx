"use client";

import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Eye,
  Info,
  Loader2,
  Lock,
  MessageSquareText,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useExitGuard } from "@/components/exit-guard";
import { ApprovalBadge, InitialsAvatar, MiniProgress, StatusPill } from "@/components/ui";
import { cn, formatDate, formatDateTime } from "@/lib/format";
import type {
  ApprovalStatus,
  JourneyConfirmation,
  TraineeModuleItem,
} from "@/lib/types";

type ReviewStatus = "approved" | "revision" | "incomplete";
type RowSaveState = "idle" | "pending" | "saving" | "saved" | "error" | "unsaved";

interface ReviewItem extends TraineeModuleItem {
  localNote: string;
  saveState: RowSaveState;
  saveError?: string;
}

interface ReviewResponse {
  ok?: boolean;
  error?: string;
  approvalStatus?: ApprovalStatus;
  approvalNote?: string;
  approvedAt?: string | null;
  approvedByName?: string | null;
}

const DEBOUNCE_MS = 650;

function isReviewed(status: ApprovalStatus): status is ReviewStatus {
  return status === "approved" || status === "revision" || status === "incomplete";
}

function toRows(items: TraineeModuleItem[]): ReviewItem[] {
  return items.map((item) => ({ ...item, localNote: item.approvalNote ?? "", saveState: "idle" }));
}

function hasTrainingPeriodEnded(trainingEndDate: string | null): boolean {
  if (!trainingEndDate) return false;
  const endedAt = new Date(`${trainingEndDate}T23:59:59`).getTime();
  return !Number.isNaN(endedAt) && endedAt < Date.now();
}

function RowIndicator({ state }: { state: RowSaveState }) {
  if (state === "pending" || state === "saving") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-600">
        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.9} />
        Menyimpan…
      </span>
    );
  }
  if (state === "error") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-red-600">
        <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.9} />
        Gagal menyimpan
      </span>
    );
  }
  if (state === "unsaved") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted">
        <Info className="h-3.5 w-3.5" strokeWidth={1.9} />
        Pilih status untuk menyimpan catatan
      </span>
    );
  }
  if (state === "saved") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ihg">
        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.9} />
        Tersimpan
      </span>
    );
  }
  return null;
}

const STATUS_OPTIONS: Array<{
  value: ReviewStatus;
  label: string;
  hint: string;
  activeClass: string;
  icon: typeof Check;
}> = [
  {
    value: "approved",
    label: "Approved",
    hint: "Item memenuhi standar",
    activeClass: "border-ihg bg-ihg text-white shadow-sm",
    icon: Check,
  },
  {
    value: "revision",
    label: "Perlu Revisi",
    hint: "Trainee perlu melengkapi",
    activeClass: "border-amber-500 bg-amber-500 text-white shadow-sm",
    icon: RefreshCw,
  },
  {
    value: "incomplete",
    label: "Belum Lengkap",
    hint: "Belum dikerjakan / tuntas",
    activeClass: "border-red-600 bg-red-600 text-white shadow-sm",
    icon: CircleAlert,
  },
];

export function ReviewWorkspace({
  trainee,
  initialItems,
  confirmation: initialConfirmation,
  hrdVerifiedAt,
  finalized,
  canReview,
  roleLabel,
  trainingStartDate = null,
  trainingEndDate = null,
}: {
  trainee: { id: number; fullName: string; username: string; department: string; cohort: string | null; photoUrl: string | null };
  initialItems: TraineeModuleItem[];
  confirmation: JourneyConfirmation | null;
  hrdVerifiedAt: string | null;
  finalized: boolean;
  canReview: boolean;
  roleLabel: string;
  trainingStartDate?: string | null;
  trainingEndDate?: string | null;
}) {
  const router = useRouter();
  const [items, setItems] = useState<ReviewItem[]>(() => toRows(initialItems));
  const [confirmation, setConfirmation] = useState<JourneyConfirmation | null>(initialConfirmation);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmNote, setConfirmNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirmNotice, setConfirmNotice] = useState<string | null>(null);

  const itemsRef = useRef(items);
  const pendingRef = useRef<Map<number, { status: ReviewStatus; note: string }>>(new Map());
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const seqRef = useRef<Map<number, number>>(new Map());
  const mountedRef = useRef(true);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const saveItem = useCallback(
    async (moduleId: number, payload: { status: ReviewStatus; note: string }, seq: number, keepalive: boolean) => {
      if (mountedRef.current) {
        setItems((prev) =>
          prev.map((item) =>
            item.moduleId === moduleId ? { ...item, saveState: "saving", saveError: undefined } : item,
          ),
        );
      }
      try {
        const response = await fetch("/api/reviews", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            traineeId: trainee.id,
            moduleId,
            status: payload.status,
            note: payload.note,
          }),
          keepalive,
        });
        const data = (await response.json().catch(() => null)) as ReviewResponse | null;
        if (!response.ok || !data?.ok) {
          throw new Error(data?.error ?? "Server tidak dapat menyimpan tinjauan.");
        }
        if (seqRef.current.get(moduleId) !== seq) return;
        if (!mountedRef.current) return;
        setItems((prev) =>
          prev.map((item) =>
            item.moduleId === moduleId
              ? {
                  ...item,
                  approvalStatus: data.approvalStatus ?? payload.status,
                  approvalNote: data.approvalNote ?? payload.note,
                  approvedAt: data.approvedAt ?? item.approvedAt,
                  approvedByName: data.approvedByName ?? item.approvedByName,
                  saveState: "saved",
                  saveError: undefined,
                }
              : item,
          ),
        );
      } catch (error) {
        if (seqRef.current.get(moduleId) !== seq) return;
        if (!mountedRef.current) return;
        const message = error instanceof Error ? error.message : "Gagal menyimpan tinjauan.";
        setItems((prev) =>
          prev.map((item) =>
            item.moduleId === moduleId ? { ...item, saveState: "error", saveError: message } : item,
          ),
        );
      }
    },
    [trainee.id],
  );

  const flushOne = useCallback(
    (moduleId: number, keepalive: boolean) => {
      const timer = timersRef.current.get(moduleId);
      if (timer) {
        clearTimeout(timer);
        timersRef.current.delete(moduleId);
      }
      const payload = pendingRef.current.get(moduleId);
      if (!payload) return;
      pendingRef.current.delete(moduleId);
      const seq = seqRef.current.get(moduleId) ?? 0;
      void saveItem(moduleId, payload, seq, keepalive);
    },
    [saveItem],
  );

  const flushAll = useCallback(
    (keepalive: boolean) => {
      for (const moduleId of Array.from(pendingRef.current.keys())) {
        flushOne(moduleId, keepalive);
      }
    },
    [flushOne],
  );

  const flushRef = useRef(flushAll);
  useEffect(() => {
    flushRef.current = flushAll;
  }, [flushAll]);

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
      for (const timer of timersRef.current.values()) clearTimeout(timer);
      timersRef.current.clear();
      if (pendingRef.current.size > 0) flushRef.current(true);
    };
  }, []);

  const queueSave = useCallback(
    (moduleId: number, status: ReviewStatus, note: string, immediate: boolean) => {
      if (!canReview || finalized) return;
      pendingRef.current.set(moduleId, { status, note });
      seqRef.current.set(moduleId, (seqRef.current.get(moduleId) ?? 0) + 1);
      setItems((prev) =>
        prev.map((item) =>
          item.moduleId === moduleId
            ? { ...item, approvalStatus: status, saveState: "pending", saveError: undefined }
            : item,
        ),
      );
      const existingTimer = timersRef.current.get(moduleId);
      if (existingTimer) clearTimeout(existingTimer);
      const timer = setTimeout(
        () => {
          timersRef.current.delete(moduleId);
          flushOne(moduleId, false);
        },
        immediate ? 0 : DEBOUNCE_MS,
      );
      timersRef.current.set(moduleId, timer);
    },
    [canReview, finalized, flushOne],
  );

  const handleStatus = useCallback(
    (item: ReviewItem, status: ReviewStatus) => {
      if (!canReview || finalized) return;
      if (item.approvalStatus === status && item.saveState !== "error") return;
      queueSave(item.moduleId, status, item.localNote, true);
    },
    [canReview, finalized, queueSave],
  );

  const handleNoteChange = useCallback(
    (item: ReviewItem, value: string) => {
      if (!canReview || finalized) return;
      setItems((prev) =>
        prev.map((entry) => (entry.moduleId === item.moduleId ? { ...entry, localNote: value } : entry)),
      );
      if (isReviewed(item.approvalStatus)) {
        queueSave(item.moduleId, item.approvalStatus, value, false);
      } else {
        setItems((prev) =>
          prev.map((entry) =>
            entry.moduleId === item.moduleId
              ? { ...entry, saveState: value.trim().length > 0 ? "unsaved" : "idle" }
              : entry,
          ),
        );
      }
    },
    [canReview, finalized, queueSave],
  );

  const retryItem = useCallback(
    (item: ReviewItem) => {
      if (!isReviewed(item.approvalStatus)) return;
      queueSave(item.moduleId, item.approvalStatus, item.localNote, true);
    },
    [queueSave],
  );

  const errorItems = items.filter((item) => item.saveState === "error");
  const pendingNotes = items.filter((item) => item.saveState === "unsaved");
  const localDirty =
    items.some((item) => item.saveState === "pending" || item.saveState === "saving" || item.saveState === "error") ||
    pendingNotes.length > 0;

  const counts = useMemo(() => {
    const approved = items.filter((item) => item.approvalStatus === "approved").length;
    const revision = items.filter((item) => item.approvalStatus === "revision").length;
    const incomplete = items.filter((item) => item.approvalStatus === "incomplete").length;
    const pending = items.filter((item) => item.approvalStatus === "submitted").length;
    const draft = items.filter((item) => item.approvalStatus === "draft").length;
    const filled = items.filter((item) => item.isChecked).length;
    return { total: items.length, filled, approved, revision, incomplete, pending, draft, reviewed: approved + revision + incomplete };
  }, [items]);

  const confirmedAt = confirmation?.confirmed_at ?? null;
  const reviewedSinceConfirmation = useMemo(
    () =>
      items.filter(
        (item) =>
          isReviewed(item.approvalStatus) &&
          item.approvedAt !== null &&
          (confirmedAt === null || item.approvedAt > confirmedAt),
      ).length,
    [items, confirmedAt],
  );

  const guardDirty = localDirty || (canReview && !finalized && reviewedSinceConfirmation > 0);
  useExitGuard(
    guardDirty,
    localDirty
      ? "Ada perubahan tinjauan yang belum selesai tersimpan. Tunggu indikator “Tersimpan” sebelum meninggalkan halaman."
      : "Masih ada hasil tinjauan yang belum diajukan sebagai permintaan kelulusan ke HRD. Jika keluar sekarang, hasil tinjauan tersimpan tetapi belum dikirim untuk persetujuan HRD.",
  );

  const willBePartial = counts.approved < counts.total || counts.filled < counts.total;
  const canConfirm = canReview && !finalized && counts.reviewed > 0 && !confirming;
  const showPartialWarning = counts.reviewed === 0;
  const periodEnded = hasTrainingPeriodEnded(trainingEndDate);
  const partialReasonTooShort = willBePartial && confirmNote.trim().length < 10;

  function fillPeriodEndReason() {
    const endLabel = trainingEndDate ? formatDate(trainingEndDate) : "hari ini";
    setConfirmNote(
      `Masa training berakhir pada ${endLabel}. Permintaan kelulusan parsial diajukan karena ${counts.approved}/${counts.total} item disetujui dan ${counts.filled}/${counts.total} item terisi.`,
    );
  }

  async function submitConfirmation() {
    setConfirming(true);
    setConfirmError(null);
    try {
      const response = await fetch("/api/reviews/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ traineeId: trainee.id, note: confirmNote }),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            error?: string;
            confirmation?: {
              filledCount: number;
              approvedCount: number;
              totalItems: number;
              isPartial: boolean;
              confirmedAt: string;
            };
          }
        | null;
      if (!response.ok || !data?.ok || !data.confirmation) {
        setConfirmError(data?.error ?? "Pengajuan gagal. Coba lagi.");
        return;
      }
      const c = data.confirmation;
      setConfirmation((prev) => ({
        id: prev?.id ?? 0,
        property_id: prev?.property_id ?? 0,
        trainee_id: trainee.id,
        department: trainee.department,
        confirmed_by: prev?.confirmed_by ?? 0,
        filled_count: c.filledCount,
        approved_count: c.approvedCount,
        total_items: c.totalItems,
        is_partial: c.isPartial ? 1 : 0,
        note: confirmNote.trim(),
        confirmed_at: c.confirmedAt,
        confirmer_name: prev?.confirmer_name ?? "Anda",
        confirmer_role: prev?.confirmer_role ?? "supervisor",
      }));
      setConfirmOpen(false);
      setConfirmNote("");
      setConfirmNotice(
        c.isPartial
          ? `Permintaan kelulusan parsial terkirim ke HRD (${c.approvedCount}/${c.totalItems} item disetujui, ${c.filledCount}/${c.totalItems} item terisi).`
          : `Permintaan kelulusan lengkap terkirim ke HRD (${c.approvedCount}/${c.totalItems} item disetujui).`,
      );
      router.refresh();
    } catch {
      setConfirmError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setConfirming(false);
    }
  }

  const evalHref = `/evaluations/${trainee.id}`;
  const showPeriodEndedBadge = Boolean(trainingStartDate || trainingEndDate);

  return (
    <div className="space-y-5">
      {/* Ringkasan trainee */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <p className="section-label mb-1.5">
              {roleLabel} · Ruang Tinjauan {canReview ? "" : "(hanya baca)"}
            </p>
            <div className="flex items-center gap-3">
              <InitialsAvatar name={trainee.fullName} photoUrl={trainee.photoUrl} />
              <h2 className="text-xl font-bold tracking-tight text-navy sm:text-2xl">{trainee.fullName}</h2>
            </div>
            <p className="mt-1 text-xs text-muted">
              <span className="font-mono">{trainee.username}</span> · Departemen {trainee.department} · Cohort{" "}
              {trainee.cohort ?? "—"}
            </p>
            {showPeriodEndedBadge ? (
              <p className="mt-1 text-xs text-muted">
                Masa training: {trainingStartDate ? formatDate(trainingStartDate) : "—"} –{" "}
                {trainingEndDate ? formatDate(trainingEndDate) : "—"}
                {trainingEndDate ? (
                  <span className={cn("font-semibold", periodEnded ? "text-amber-700" : "text-ihg")}>
                    {" "}
                    · {periodEnded ? "telah berakhir" : "masih berjalan"}
                  </span>
                ) : null}
              </p>
            ) : null}
            <div className="mt-3 flex max-w-sm flex-col gap-1.5">
              <MiniProgress filled={counts.filled} approved={counts.approved} total={counts.total} />
            </div>
          </div>

          <div className="flex flex-col gap-3 xl:items-end">
            <div className="flex flex-wrap items-center gap-2">
              {finalized ? (
                <StatusPill tone="success">Selesai — Ditandatangani GM</StatusPill>
              ) : confirmation ? (
                confirmation.is_partial === 1 ? (
                  <StatusPill tone="warning">Permintaan parsial</StatusPill>
                ) : (
                  <StatusPill tone="success">Permintaan lengkap</StatusPill>
                )
              ) : (
                <StatusPill tone="neutral">Belum ada permintaan</StatusPill>
              )}
              {hrdVerifiedAt ? (
                <StatusPill tone="info">
                  <ShieldCheck className="h-3 w-3" strokeWidth={2} />
                  Permintaan disetujui HRD
                </StatusPill>
              ) : null}
              {counts.revision > 0 ? <StatusPill tone="warning">{counts.revision} revisi</StatusPill> : null}
              {counts.incomplete > 0 ? <StatusPill tone="danger">{counts.incomplete} belum lengkap</StatusPill> : null}
              {counts.pending > 0 ? <StatusPill tone="neutral">{counts.pending} menunggu tinjauan</StatusPill> : null}
            </div>
            {!canReview ? (
              <div className="flex flex-wrap items-center gap-2">
                <Link href={evalHref} className="btn-secondary btn-sm">
                  <Eye className="h-3.5 w-3.5" strokeWidth={1.8} />
                  Buka Halaman Evaluasi
                </Link>
              </div>
            ) : null}
          </div>
        </div>

        {confirmation ? (
          <div
            className={cn(
              "mt-5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed",
              confirmation.is_partial === 1 ? "border-amber-200 bg-amber-50/70" : "border-line bg-surface/70",
            )}
          >
            <span className="font-semibold text-ink">Permintaan kelulusan terakhir:</span>{" "}
            {formatDateTime(confirmation.confirmed_at)} oleh {confirmation.confirmer_name ?? "Supervisor"} ·{" "}
            {confirmation.approved_count}/{confirmation.total_items} item disetujui ·{" "}
            {confirmation.filled_count}/{confirmation.total_items} item terisi ·{" "}
            {confirmation.is_partial === 1 ? "parsial" : "lengkap"}
            {confirmation.note ? (
              <span className="mt-1 block">
                <span className="font-semibold text-ink">Alasan / catatan supervisor:</span> “{confirmation.note}”
              </span>
            ) : null}
          </div>
        ) : null}

        {confirmNotice ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-ihg/20 bg-ihg-soft px-3.5 py-3 text-xs leading-relaxed text-ihg">
            <Send className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
            <p className="flex-1 font-medium">{confirmNotice}</p>
            <button
              type="button"
              onClick={() => setConfirmNotice(null)}
              className="shrink-0 font-semibold underline-offset-2 hover:underline"
            >
              Tutup
            </button>
          </div>
        ) : null}

        {finalized ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-ihg/20 bg-ihg-soft px-3.5 py-3 text-xs leading-relaxed text-ihg">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
            <p>
              General Manager telah menandatangani penyelesaian akhir. Seluruh checklist dan tinjauan terkunci dan
              tidak dapat diubah lagi.
            </p>
          </div>
        ) : null}

        {canReview && !finalized && reviewedSinceConfirmation > 0 ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
            <p>
              {confirmation
                ? `Ada ${reviewedSinceConfirmation} item yang ditinjau atau diubah setelah permintaan kelulusan terakhir. Ajukan ulang permintaan agar HRD menilai data terbaru.`
                : "Belum ada permintaan kelulusan yang diajukan ke HRD. Tinjau minimal satu item lalu ajukan permintaan kelulusan."}
            </p>
          </div>
        ) : null}

        {canReview && !finalized ? (
          <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs leading-relaxed text-muted">
              <p>
                <span className="font-semibold text-ink">{counts.reviewed}</span> dari {counts.total} item telah ditinjau
                ({counts.approved} approved · {counts.revision} revisi · {counts.incomplete} belum lengkap).
              </p>
              {showPartialWarning ? (
                <p className="mt-1 font-medium text-amber-700">
                  Minimal 1 item harus ditinjau sebelum mengajukan permintaan kelulusan.
                </p>
              ) : willBePartial ? (
                <p className="mt-1 font-medium text-amber-700">
                  Permintaan kelulusan akan diajukan sebagai <span className="font-bold">permintaan parsial</span>{" "}
                  karena belum seluruh item terisi dan disetujui. Alasan wajib disertakan.
                </p>
              ) : (
                <p className="mt-1 font-medium text-ihg">
                  Seluruh item terisi dan disetujui — permintaan kelulusan lengkap siap diajukan.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setConfirmError(null);
                setConfirmNotice(null);
                setConfirmOpen(true);
              }}
              disabled={!canConfirm}
              className={cn("shrink-0", canConfirm ? "btn-primary" : "btn-primary")}
            >
              <Send className="h-4 w-4" strokeWidth={1.8} />
              Ajukan Permintaan Kelulusan
            </button>
          </div>
        ) : null}

        {!canReview ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-3 text-xs leading-relaxed text-muted">
            <Eye className="mt-0.5 h-4 w-4 shrink-0 text-navy" strokeWidth={1.8} />
            <p>
              Anda melihat ruang tinjauan dalam mode hanya baca. Persetujuan item hanya dapat dilakukan Supervisor
              Departemen. Persetujuan permintaan kelulusan dilakukan HRD melalui halaman evaluasi.{" "}
              {!finalized ? (
                <Link href={evalHref} className="font-semibold text-ihg hover:underline">
                  Buka halaman evaluasi
                </Link>
              ) : null}
            </p>
          </div>
        ) : null}
      </section>

      {/* Daftar item */}
      <ol className="space-y-4">
        {items.map((item, index) => {
          const reviewed = isReviewed(item.approvalStatus);
          const statusOption = STATUS_OPTIONS.find((option) => option.value === item.approvalStatus);
          return (
            <li
              key={item.moduleId}
              className={cn(
                "card overflow-hidden",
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
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold leading-snug text-navy sm:text-[15px]">{item.title}</h3>
                      <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-muted">
                        {item.scope === "onboarding" ? "Onboarding Umum" : `Departemen ${item.department ?? trainee.department}`}
                      </p>
                    </div>
                    <ApprovalBadge status={item.approvalStatus} />
                  </div>
                  {item.description ? <p className="mt-1.5 text-xs leading-relaxed text-muted">{item.description}</p> : null}
                </div>
              </div>

              <div className="mt-4 space-y-4 px-4 pb-4 sm:px-5 sm:pb-5">
                {/* Isian trainee */}
                <div className="rounded-xl border border-line bg-surface/60 px-3.5 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Isian Trainee</p>
                    {item.isChecked ? (
                      <StatusPill tone="success" dot={false}>
                        <Check className="h-3 w-3" strokeWidth={2.4} />
                        Sudah dicentang
                      </StatusPill>
                    ) : (
                      <StatusPill tone="neutral" dot={false}>
                        Belum dicentang
                      </StatusPill>
                    )}
                  </div>
                  <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-ink">
                    <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={1.8} />
                    {item.notes.trim() ? (
                      <span className="whitespace-pre-line">{item.notes}</span>
                    ) : (
                      <span className="text-muted">Trainee tidak menulis catatan pada item ini.</span>
                    )}
                  </p>
                  {item.autosavedAt ? (
                    <p className="mt-1.5 text-[10px] text-muted">Pembaruan terakhir trainee: {formatDateTime(item.autosavedAt)}</p>
                  ) : null}
                </div>

                {/* Kontrol tinjauan */}
                {canReview && !finalized ? (
                  <div>
                    <p className="label">Tindakan tinjauan Supervisor</p>
                    <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label={`Status tinjauan untuk ${item.title}`}>
                      {STATUS_OPTIONS.map((option) => {
                        const active = item.approvalStatus === option.value;
                        const Icon = option.icon;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => handleStatus(item, option.value)}
                            aria-pressed={active}
                            disabled={item.saveState === "saving"}
                            className={cn(
                              "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ihg/40 disabled:cursor-wait sm:text-sm",
                              active
                                ? option.activeClass
                                : "border-line bg-white text-ink hover:border-ihg/40 hover:bg-ihg-soft/40",
                            )}
                          >
                            <Icon className="h-4 w-4 shrink-0" strokeWidth={2.1} />
                            <span className="min-w-0">
                              <span className="block leading-tight">{option.label}</span>
                              <span className={cn("mt-0.5 block text-[10px] font-medium leading-tight", active ? "text-white/80" : "text-muted")}>
                                {option.hint}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-3">
                      <label htmlFor={`review-note-${item.moduleId}`} className="label">
                        Catatan untuk trainee{" "}
                        <span className="font-normal normal-case tracking-normal">
                          {reviewed ? "(tersimpan otomatis)" : "(disimpan saat status dipilih)"}
                        </span>
                      </label>
                      <textarea
                        id={`review-note-${item.moduleId}`}
                        value={item.localNote}
                        onChange={(event) => handleNoteChange(item, event.target.value)}
                        maxLength={500}
                        rows={2}
                        disabled={item.saveState === "saving"}
                        placeholder={
                          reviewed
                            ? "Tambahkan umpan balik atau arahan perbaikan untuk trainee…"
                            : "Tulis catatan terlebih dahulu, lalu pilih salah satu status tinjauan di atas."
                        }
                        className="textarea min-h-[70px]"
                      />
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-muted">{item.localNote.length}/500 karakter</span>
                        <RowIndicator state={item.saveState} />
                      </div>
                      {item.saveState === "error" ? (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-relaxed text-red-700">
                          <span>{item.saveError ?? "Gagal menyimpan tinjauan."}</span>
                          <button type="button" onClick={() => retryItem(item)} className="btn-secondary btn-sm">
                            <RefreshCw className="h-3 w-3" strokeWidth={1.9} />
                            Coba lagi
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-line px-3.5 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Catatan Supervisor</p>
                    {item.approvalNote.trim() ? (
                      <>
                        <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-ink">{item.approvalNote}</p>
                        <p className="mt-1.5 text-[10px] text-muted">
                          {item.approvedByName ?? "Supervisor"}
                          {item.approvedAt ? ` · ${formatDateTime(item.approvedAt)}` : ""}
                          {statusOption ? ` · ${statusOption.label}` : ""}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1.5 text-xs text-muted">
                        {reviewed ? "Tidak ada catatan tambahan dari Supervisor." : "Item ini belum ditinjau Supervisor."}
                      </p>
                    )}
                  </div>
                )}

                {canReview && !finalized && reviewed && item.saveState === "idle" && item.approvedAt ? (
                  <p className="flex items-center gap-1.5 text-[11px] text-muted">
                    <Clock3 className="h-3.5 w-3.5" strokeWidth={1.8} />
                    Ditinjau {formatDateTime(item.approvedAt)} oleh {item.approvedByName ?? "Supervisor"}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>

      {errorItems.length > 0 ? (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-red-200 bg-red-50 p-4 text-xs text-red-700">
          <p className="font-medium">
            {errorItems.length} item gagal disimpan. Periksa koneksi lalu coba lagi sebelum mengajukan permintaan kelulusan.
          </p>
          <button
            type="button"
            onClick={() => errorItems.forEach((item) => retryItem(item))}
            className="btn-secondary btn-sm"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.9} />
            Coba lagi semua
          </button>
        </div>
      ) : null}

      {/* Modal permintaan kelulusan */}
      {confirmOpen ? (
        <div
          className="no-print fixed inset-0 z-[70] flex items-end justify-center bg-navy/50 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-line bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ihg-soft text-ihg">
                  <Send className="h-[18px] w-[18px]" strokeWidth={1.8} />
                </span>
                <div>
                  <h2 id="confirm-modal-title" className="text-base font-bold text-navy">
                    Ajukan Permintaan Kelulusan
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    {trainee.fullName} · {trainee.department}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={confirming}
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-50"
                aria-label="Tutup dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
              {[
                { label: "Approved", value: counts.approved, tone: "text-ihg" },
                { label: "Revisi", value: counts.revision, tone: "text-amber-700" },
                { label: "Belum lengkap", value: counts.incomplete, tone: "text-red-700" },
                { label: "Belum ditinjau", value: counts.pending + counts.draft, tone: "text-muted" },
              ].map((entry) => (
                <div key={entry.label} className="rounded-xl bg-surface px-3 py-2.5">
                  <dt className="text-[10px] uppercase tracking-wider text-muted">{entry.label}</dt>
                  <dd className={cn("mt-0.5 text-lg font-bold", entry.tone)}>{entry.value}</dd>
                </div>
              ))}
            </dl>

            <div
              className={cn(
                "mt-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed",
                willBePartial ? "border-amber-200 bg-amber-50 text-amber-800" : "border-ihg/20 bg-ihg-soft text-ihg",
              )}
            >
              {willBePartial ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
              )}
              <p>
                {willBePartial ? (
                  <>
                    Permintaan akan ditandai <span className="font-bold">parsial</span>: {counts.approved}/
                    {counts.total} item disetujui dan {counts.filled}/{counts.total} item terisi. Alasan wajib diisi.
                    HRD akan menilai permintaan ini sebelum meneruskannya kepada General Manager.
                  </>
                ) : (
                  <>Seluruh {counts.total} item terisi dan disetujui. Permintaan kelulusan lengkap diajukan kepada HRD.</>
                )}
              </p>
            </div>

            {hrdVerifiedAt ? (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                <p>
                  Permintaan ini sudah disetujui HRD. Pengajuan ulang akan membuka ulang persetujuan HRD (dan tanda
                  tangan akhir General Manager bila ada) sehingga perlu ditinjau kembali.
                </p>
              </div>
            ) : null}

            {willBePartial && periodEnded ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                <div className="min-w-0 flex-1">
                  <p>
                    Masa training trainee telah berakhir{trainingEndDate ? ` pada ${formatDate(trainingEndDate)}` : ""}.
                    Anda dapat menjelaskan kondisi ini sebagai alasan permintaan kelulusan parsial.
                  </p>
                  <button
                    type="button"
                    onClick={fillPeriodEndReason}
                    disabled={confirming}
                    className="mt-1.5 font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700"
                  >
                    Gunakan alasan masa training berakhir
                  </button>
                </div>
              </div>
            ) : null}

            <div className="mt-4">
              <label htmlFor="confirm-note" className="label">
                Alasan / Catatan untuk HRD{" "}
                <span className="font-normal normal-case tracking-normal">
                  {willBePartial ? "(wajib, min. 10 karakter)" : "(opsional)"}
                </span>
              </label>
              <textarea
                id="confirm-note"
                value={confirmNote}
                onChange={(event) => setConfirmNote(event.target.value)}
                maxLength={600}
                rows={3}
                disabled={confirming}
                placeholder={
                  willBePartial
                    ? "Wajib: jelaskan kondisi learning journey dan alasan permintaan kelulusan, misalnya masa training telah berakhir."
                    : "Opsional: tambahkan catatan untuk HRD."
                }
                className="textarea"
              />
              <p className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted">
                <span className={cn(partialReasonTooShort && "font-medium text-amber-700")}>
                  {willBePartial && partialReasonTooShort
                    ? `Alasan minimal 10 karakter (${confirmNote.trim().length}/10).`
                    : willBePartial
                      ? "Alasan wajib untuk permintaan kelulusan parsial."
                      : "Catatan opsional untuk permintaan kelulusan lengkap."}
                </span>
                <span>{confirmNote.length}/600</span>
              </p>
            </div>

            {confirmError ? (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                <span>{confirmError}</span>
              </div>
            ) : null}

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setConfirmOpen(false)} disabled={confirming} className="btn-secondary">
                Batal
              </button>
              <button
                type="button"
                onClick={submitConfirmation}
                disabled={confirming || counts.reviewed === 0 || localDirty || partialReasonTooShort}
                className="btn-primary"
              >
                {confirming ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Mengirim…
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" strokeWidth={1.8} />
                    {willBePartial ? "Ajukan Permintaan Parsial" : "Ajukan Permintaan Lengkap"}
                  </>
                )}
              </button>
            </div>
            {localDirty ? (
              <p className="mt-2 text-right text-[11px] font-medium text-amber-700">
                Tunggu semua perubahan tersimpan sebelum mengirim.
              </p>
            ) : partialReasonTooShort ? (
              <p className="mt-2 text-right text-[11px] font-medium text-amber-700">
                Alasan permintaan kelulusan parsial wajib diisi minimal 10 karakter.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
