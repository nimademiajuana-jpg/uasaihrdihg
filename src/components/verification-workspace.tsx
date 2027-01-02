"use client";

import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronRight,
  Download,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { InitialsAvatar, StatusPill } from "@/components/ui";
import { DEPARTMENT_LABELS, ROLE_LABELS } from "@/lib/constants";
import { cn, formatDate, formatDateTime, percent } from "@/lib/format";
import type { ManagedUser, TraineeOverview } from "@/lib/types";

const CARD_CLASS =
  "rounded-2xl border border-[#e4e0d8] bg-white shadow-[0_1px_3px_rgba(30,41,59,0.04)]";

export interface VerificationItem {
  account: ManagedUser;
  overview: TraineeOverview;
  needsVerification: boolean;
  needsUpload: boolean;
}

interface Feedback {
  tone: "success" | "error";
  text: string;
}

function approvalStatusLabel(status: string): string {
  if (status === "revision") return "Perlu revisi";
  if (status === "incomplete") return "Belum lengkap";
  if (status === "submitted") return "Menunggu tinjauan Supervisor";
  if (status === "draft") return "Belum diisi";
  return status;
}

function hasTrainingPeriodEnded(endDate: string | null): boolean {
  if (!endDate) return false;
  const endedAt = new Date(`${endDate.slice(0, 10)}T23:59:59`).getTime();
  return !Number.isNaN(endedAt) && endedAt < Date.now();
}

function ProgressRing({
  value,
  display,
  sublabel,
  size = 82,
  stroke = 8,
}: {
  value: number;
  display: string;
  sublabel: string;
  size?: number;
  stroke?: number;
}) {
  const safeValue = Math.max(0, Math.min(100, value));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - safeValue / 100);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e2e5e3" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#1e6b44"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold leading-none tracking-tight text-slateink">{display}</span>
        <span className="mt-1 text-[9px] font-semibold uppercase tracking-wider text-[#7b7f85]">{sublabel}</span>
      </div>
    </div>
  );
}

export function VerificationWorkspace({ items }: { items: VerificationItem[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [uploadedIds, setUploadedIds] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const selected = useMemo(
    () => items.find((item) => item.account.id === selectedId) ?? null,
    [items, selectedId],
  );

  function selectAccount(id: number) {
    setSelectedId(id);
    setFeedback(null);
    setUploadingId(null);
  }

  async function publishCertificate(certificateId: number) {
    setUploadingId(certificateId);
    setFeedback(null);
    try {
      const response = await fetch(`/api/certificates/${certificateId}/publish`, { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        throw new Error(data.error ?? "Gagal mengunggah sertifikat.");
      }
      setUploadedIds((current) =>
        current.includes(certificateId) ? current : [...current, certificateId],
      );
      setFeedback({
        tone: "success",
        text: data.message ?? "Sertifikat berhasil diunggah ke halaman trainee.",
      });
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "Gagal mengunggah sertifikat.",
      });
    } finally {
      setUploadingId(null);
    }
  }

  const selectedAccount = selected?.account ?? null;
  const selectedOverview = selected?.overview ?? null;
  const selectedConfirmation = selectedOverview?.latestConfirmation ?? null;
  const selectedTrainingPeriodEnded = hasTrainingPeriodEnded(
    selectedOverview?.trainee.trainingEndDate ?? null,
  );
  const selectedCertificate = selectedOverview?.certificate ?? null;
  const selectedCertificatePublished = selectedCertificate
    ? selectedCertificate.is_published === 1 || uploadedIds.includes(selectedCertificate.id)
    : false;

  const masteryItems = selectedOverview?.items ?? [];
  const masteryTotal = masteryItems.length;
  const masteryApproved = masteryItems.filter(
    (item) => item.isChecked && item.approvalStatus === "approved",
  ).length;
  const masteryPercent = percent(masteryApproved, masteryTotal);
  const masteryRemaining = Math.max(0, masteryTotal - masteryApproved);
  const remainingMasteryItems = masteryItems.filter(
    (item) => !(item.isChecked && item.approvalStatus === "approved"),
  );
  const masteryAreaMap = new Map<string, { label: string; total: number; approved: number }>();
  for (const item of masteryItems) {
    const label =
      item.scope === "onboarding"
        ? "Onboarding Umum"
        : item.division ?? DEPARTMENT_LABELS[item.department ?? ""] ?? item.department ?? "Umum";
    const area = masteryAreaMap.get(label) ?? { label, total: 0, approved: 0 };
    area.total += 1;
    if (item.isChecked && item.approvalStatus === "approved") area.approved += 1;
    masteryAreaMap.set(label, area);
  }
  const masteredAreas = Array.from(masteryAreaMap.values()).filter((area) => area.approved > 0);
  const aiSummary = selectedOverview?.aiSummary ?? null;

  return (
    <div>
      <header className="mb-6 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-forest">Persetujuan HRD</p>
          <h1 className="mt-0.5 text-[28px] font-semibold leading-tight tracking-[-0.01em] text-slateink sm:text-[32px]">
            Verifikasi &amp; Persetujuan
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-[#7b7f85]">
            Permintaan kelulusan Supervisor Departemen yang menunggu persetujuan HRD dan sertifikat yang perlu diunggah
            ke halaman trainee.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:mt-1">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#e4e0d8] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#5b6264]">
            <ShieldCheck className="h-3.5 w-3.5 text-forest" strokeWidth={2} />
            {items.length} akun perlu ditindaklanjuti
          </span>
        </div>
      </header>

      {items.length === 0 ? (
        <section className={cn(CARD_CLASS, "flex flex-col items-center justify-center px-5 py-14 text-center")}>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-forest-soft text-forest">
            <CheckCircle2 className="h-6 w-6" strokeWidth={1.8} />
          </span>
          <p className="mt-3 text-sm font-semibold text-slateink">Tidak ada permintaan yang perlu ditindaklanjuti</p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#7b7f85]">
            Semua permintaan kelulusan sudah disetujui HRD dan seluruh sertifikat sudah diunggah ke halaman trainee.
          </p>
        </section>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[330px_minmax(0,1fr)]">
          <aside className={cn(CARD_CLASS, "overflow-hidden")}>
            <div className="flex items-center justify-between gap-2 border-b border-[#e4e0d8] px-4 py-3.5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#f4f1eb] text-slateink">
                  <Users className="h-4 w-4" strokeWidth={1.9} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-slateink">Akun Perlu Tindak Lanjut</h2>
                  <p className="text-[10px] text-[#7b7f85]">Pilih akun untuk melihat detail</p>
                </div>
              </div>
              <span className="rounded-full bg-forest-soft px-2 py-0.5 text-[10px] font-semibold text-forest">
                {items.length}
              </span>
            </div>

            <ul className="thin-scroll max-h-[70vh] divide-y divide-[#efece6] overflow-y-auto">
              {items.map((item) => {
                const { account, overview } = item;
                const certificate = overview.certificate;
                const published = certificate
                  ? certificate.is_published === 1 || uploadedIds.includes(certificate.id)
                  : false;
                const showUploadBadge = Boolean(certificate && !published);
                const active = selectedId === account.id;
                return (
                  <li key={account.id}>
                    <button
                      type="button"
                      onClick={() => selectAccount(account.id)}
                      aria-pressed={active}
                      className={cn(
                        "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/30",
                        active ? "bg-forest-soft/45" : "hover:bg-[#fbfaf8]",
                      )}
                    >
                      <InitialsAvatar name={account.fullName} photoUrl={account.photoUrl} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slateink">{account.fullName}</p>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-[#7b7f85]">
                          {account.username ?? "—"}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-[#7b7f85]">
                          {account.department
                            ? DEPARTMENT_LABELS[account.department] ?? account.department
                            : "—"}
                          {account.cohort ? ` · Cohort ${account.cohort}` : ""}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {item.needsVerification ? (
                            <StatusPill tone="warning" dot={false} className="px-2 py-0.5 text-[10px]">
                              Menunggu persetujuan HRD
                            </StatusPill>
                          ) : null}
                          {showUploadBadge ? (
                            <StatusPill tone="info" dot={false} className="px-2 py-0.5 text-[10px]">
                              Sertifikat perlu diunggah
                            </StatusPill>
                          ) : null}
                          {!item.needsVerification && !showUploadBadge ? (
                            <StatusPill tone="success" dot={false} className="px-2 py-0.5 text-[10px]">
                              Sertifikat sudah diunggah
                            </StatusPill>
                          ) : null}
                        </div>
                      </div>
                      <ChevronRight
                        className={cn(
                          "mt-1 h-4 w-4 shrink-0 transition-colors",
                          active ? "text-forest" : "text-[#b0b3b8]",
                        )}
                        strokeWidth={2}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <div className="min-w-0">
            {!selected || !selectedAccount || !selectedOverview ? (
              <section className={cn(CARD_CLASS, "flex flex-col items-center justify-center px-5 py-16 text-center")}>
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-forest-soft text-forest">
                  <ShieldCheck className="h-6 w-6" strokeWidth={1.8} />
                </span>
                <p className="mt-3 text-sm font-semibold text-slateink">Pilih akun untuk ditindaklanjuti</p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#7b7f85]">
                  Klik salah satu akun di daftar untuk melihat AI Auto-Summary dan E-Sertifikat trainee.
                </p>
              </section>
            ) : (
              <div className="space-y-5">
                <section className={cn(CARD_CLASS, "p-5")}>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <InitialsAvatar
                        name={selectedAccount.fullName}
                        photoUrl={selectedAccount.photoUrl}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <h2 className="truncate text-lg font-semibold tracking-[-0.01em] text-slateink">
                          {selectedAccount.fullName}
                        </h2>
                        <p className="mt-0.5 text-[11px] text-[#7b7f85]">
                          <span className="font-mono font-semibold">{selectedAccount.username ?? "—"}</span>
                          {" · "}
                          {selectedAccount.department
                            ? DEPARTMENT_LABELS[selectedAccount.department] ?? selectedAccount.department
                            : "—"}
                          {selectedAccount.cohort ? ` · Cohort ${selectedAccount.cohort}` : ""}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {selected.needsVerification ? (
                            <StatusPill tone="warning" dot={false} className="px-2 py-0.5 text-[10px]">
                              Menunggu persetujuan HRD
                            </StatusPill>
                          ) : null}
                          {selectedCertificate && !selectedCertificatePublished ? (
                            <StatusPill tone="info" dot={false} className="px-2 py-0.5 text-[10px]">
                              Sertifikat belum diunggah
                            </StatusPill>
                          ) : null}
                          {selectedAccount.gmApprovedAt ? (
                            <StatusPill tone="success" dot={false} className="px-2 py-0.5 text-[10px]">
                              Penyelesaian akhir ditandatangani GM
                            </StatusPill>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <Link
                      href={`/evaluations/${selectedAccount.id}`}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#d6ddd8] bg-white px-3.5 py-2 text-xs font-semibold text-forest transition-colors hover:bg-forest-soft"
                    >
                      Buka Evaluasi
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                    </Link>
                  </div>
                </section>

                {selectedConfirmation ||
                selectedOverview.trainee.trainingStartDate ||
                selectedOverview.trainee.trainingEndDate ? (
                  <section className={cn(CARD_CLASS, "p-5")}>
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest-soft text-forest">
                        <ShieldCheck className="h-4 w-4" strokeWidth={1.9} />
                      </span>
                      <div>
                        <h2 className="text-[16px] font-semibold text-slateink sm:text-[17px]">
                          Permintaan Kelulusan Supervisor
                        </h2>
                        <p className="text-[10px] text-[#7b7f85]">
                          Konteks pengajuan yang menjadi bahan persetujuan HRD dan penilaian AI Auto-Summary.
                        </p>
                      </div>
                    </div>

                    {selectedConfirmation ? (
                      <div className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#4b5563]">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusPill
                            tone={selectedConfirmation.is_partial === 1 ? "warning" : "success"}
                            dot={false}
                            className="px-2 py-0.5 text-[10px]"
                          >
                            {selectedConfirmation.is_partial === 1 ? "Permintaan parsial" : "Permintaan lengkap"}
                          </StatusPill>
                          <span className="text-[11px] text-[#7b7f85]">
                            Diajukan {formatDateTime(selectedConfirmation.confirmed_at)} oleh{" "}
                            {selectedConfirmation.confirmer_name ?? "Supervisor Departemen"}
                            {selectedConfirmation.confirmer_role
                              ? ` (${ROLE_LABELS[selectedConfirmation.confirmer_role] ?? selectedConfirmation.confirmer_role})`
                              : ""}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#7b7f85]">
                          {selectedConfirmation.approved_count}/{selectedConfirmation.total_items} item disetujui ·{" "}
                          {selectedConfirmation.filled_count}/{selectedConfirmation.total_items} item terisi
                        </p>
                        {selectedConfirmation.note ? (
                          <p
                            className={cn(
                              "rounded-xl border px-3 py-2.5 text-[11px] leading-relaxed",
                              selectedConfirmation.is_partial === 1
                                ? "border-amber-200 bg-amber-50 text-amber-900"
                                : "border-[#e4e0d8] bg-[#f7f6f2]/70 text-[#4b5563]",
                            )}
                          >
                            <span className="font-semibold">Alasan / catatan Supervisor:</span>{" "}
                            {selectedConfirmation.note}
                          </p>
                        ) : null}
                        {selectedConfirmation.is_partial === 1 && selectedTrainingPeriodEnded ? (
                          <p className="rounded-xl bg-amber-50 px-3 py-2 text-[10px] leading-relaxed text-amber-800">
                            Masa training telah berakhir, sementara learning journey belum tuntas. Permintaan parsial
                            ini menjadi bahan pertimbangan HRD dan General Manager.
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <p className="mt-3 text-[11px] leading-relaxed text-[#7b7f85]">
                        Belum ada permintaan kelulusan dari Supervisor Departemen untuk trainee ini.
                      </p>
                    )}

                    {selectedOverview.trainee.trainingStartDate ||
                    selectedOverview.trainee.trainingEndDate ? (
                      <p className="mt-3 border-t border-[#efece6] pt-2.5 text-[10px] leading-relaxed text-[#7b7f85]">
                        Masa training:{" "}
                        {selectedOverview.trainee.trainingStartDate
                          ? formatDate(selectedOverview.trainee.trainingStartDate)
                          : "—"}{" "}
                        s.d.{" "}
                        {selectedOverview.trainee.trainingEndDate
                          ? formatDate(selectedOverview.trainee.trainingEndDate)
                          : "—"}
                        {selectedTrainingPeriodEnded
                          ? " · telah berakhir"
                          : selectedOverview.trainee.trainingEndDate
                            ? " · masih berjalan"
                            : ""}
                      </p>
                    ) : null}
                  </section>
                ) : null}

                {feedback ? (
                  <div
                    role={feedback.tone === "error" ? "alert" : "status"}
                    className={cn(
                      "flex items-start gap-2 rounded-2xl border px-4 py-3 text-xs leading-relaxed",
                      feedback.tone === "success"
                        ? "border-forest/20 bg-forest-soft/60 text-forest"
                        : "border-red-200 bg-red-50 text-red-700",
                    )}
                  >
                    {feedback.tone === "success" ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
                    )}
                    <p>{feedback.text}</p>
                  </div>
                ) : null}

                <div className="grid items-start gap-5 xl:grid-cols-2">
                  <section className={cn(CARD_CLASS, "flex flex-col p-5")}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest-soft text-forest">
                          <Sparkles className="h-4 w-4" strokeWidth={1.9} />
                        </span>
                        <div>
                          <h2 className="text-[16px] font-semibold text-slateink sm:text-[17px]">AI Auto-Summary</h2>
                          <p className="text-[10px] text-[#7b7f85]">
                            Rangkuman penguasaan dari item yang disetujui Supervisor Departemen serta penilaian konteks
                            permintaan kelulusan.
                          </p>
                        </div>
                      </div>
                    </div>

                    {aiSummary ? (
                      <>
                        <div className="mt-4 flex items-start gap-4">
                          <ProgressRing
                            value={masteryPercent}
                            display={`${masteryPercent}%`}
                            sublabel="Dikuasai"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slateink">{selectedAccount.fullName}</p>
                            <p className="mt-0.5 text-[11px] text-[#7b7f85]">
                              {selectedAccount.department
                                ? DEPARTMENT_LABELS[selectedAccount.department] ?? selectedAccount.department
                                : "—"}{" "}
                              ·{" "}
                              <span className="font-semibold text-[#5b6264]">
                                {masteryApproved}/{masteryTotal} item disetujui
                              </span>
                            </p>
                            {aiSummary.summary_text ? (
                              <p className="mt-2 text-[11px] leading-relaxed text-[#4b5563]">
                                {aiSummary.summary_text}
                              </p>
                            ) : null}
                          </div>
                        </div>

                        {selectedOverview.aiStale ? (
                          <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-[10px] leading-snug text-amber-700">
                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" strokeWidth={2} />
                            Ringkasan AI mungkin perlu diperbarui karena ada perubahan data setelah ringkasan dibuat.
                          </p>
                        ) : null}

                        <div className="mt-4 grid grid-cols-2 gap-2.5">
                          <div className="rounded-xl bg-forest-soft/70 px-3 py-2">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-forest">
                              Sudah dikuasai
                            </p>
                            <p className="mt-1 text-lg font-semibold leading-none tracking-tight text-slateink">
                              {masteryPercent}%
                            </p>
                            <p className="mt-1 text-[10px] text-[#5b6264]">
                              {masteryApproved}/{masteryTotal} item disetujui
                            </p>
                          </div>
                          <div
                            className={cn(
                              "rounded-xl px-3 py-2",
                              masteryRemaining > 0 ? "bg-amber-50" : "bg-[#f7f6f2]",
                            )}
                          >
                            <p
                              className={cn(
                                "text-[10px] font-semibold uppercase tracking-wider",
                                masteryRemaining > 0 ? "text-amber-700" : "text-[#7b7f85]",
                              )}
                            >
                              Belum dikuasai
                            </p>
                            <p className="mt-1 text-lg font-semibold leading-none tracking-tight text-slateink">
                              {Math.max(0, 100 - masteryPercent)}%
                            </p>
                            <p className="mt-1 text-[10px] text-[#5b6264]">
                              {masteryRemaining}/{masteryTotal} item tersisa
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 space-y-3">
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-forest">
                              Area yang sudah dikuasai
                            </p>
                            {masteredAreas.length > 0 ? (
                              <>
                                <ul className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
                                  {masteredAreas.slice(0, 8).map((area) => (
                                    <li
                                      key={area.label}
                                      title={area.label}
                                      className="flex items-center gap-1.5 text-[11px] leading-snug text-[#4b5563]"
                                    >
                                      <CheckCircle2
                                        className="h-3 w-3 shrink-0 text-forest"
                                        strokeWidth={2}
                                      />
                                      <span className="min-w-0 flex-1 truncate">{area.label}</span>
                                      <span className="shrink-0 font-semibold text-[#5b6264]">
                                        {area.approved}/{area.total}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                                {masteredAreas.length > 8 ? (
                                  <p className="mt-1 text-[10px] text-[#8a8d95]">
                                    +{masteredAreas.length - 8} area lain
                                  </p>
                                ) : null}
                              </>
                            ) : (
                              <p className="mt-1.5 text-[11px] leading-snug text-[#7b7f85]">
                                Belum ada area yang dikuasai.
                              </p>
                            )}
                          </div>

                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700">
                              Yang belum dikuasai
                            </p>
                            {remainingMasteryItems.length > 0 ? (
                              <>
                                <ul className="mt-1.5 space-y-1.5">
                                  {remainingMasteryItems.slice(0, 3).map((item) => (
                                    <li
                                      key={item.moduleId}
                                      className="flex items-start gap-1.5 text-[11px] leading-snug text-[#4b5563]"
                                    >
                                      <AlertTriangle
                                        className="mt-0.5 h-3 w-3 shrink-0 text-amber-600"
                                        strokeWidth={2}
                                      />
                                      <span className="min-w-0 flex-1">{item.title}</span>
                                      <span className="shrink-0 text-[10px] font-semibold text-amber-700">
                                        {approvalStatusLabel(item.approvalStatus)}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                                {remainingMasteryItems.length > 3 ? (
                                  <p className="mt-1 pl-[18px] text-[10px] text-[#8a8d95]">
                                    +{remainingMasteryItems.length - 3} item lain
                                  </p>
                                ) : null}
                              </>
                            ) : (
                              <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-snug text-[#7b7f85]">
                                <CheckCircle2
                                  className="mt-0.5 h-3 w-3 shrink-0 text-forest"
                                  strokeWidth={2}
                                />
                                Semua item sudah dicentang dan disetujui Supervisor Departemen.
                              </p>
                            )}
                          </div>
                        </div>

                        <p className="mt-auto border-t border-[#e4e0d8] pt-3 text-[11px] text-[#7b7f85]">
                          Diperbarui {formatDateTime(aiSummary.updated_at)}
                          {aiSummary.model ? ` · Model ${aiSummary.model}` : ""}
                        </p>
                      </>
                    ) : (
                      <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-soft text-forest">
                          <Sparkles className="h-5 w-5" strokeWidth={1.8} />
                        </span>
                        <p className="mt-3 text-sm font-semibold text-slateink">Belum ada AI Auto-Summary</p>
                        <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#7b7f85]">
                          Setelah Supervisor Departemen mengajukan permintaan kelulusan, buat ringkasan di halaman
                          evaluasi.
                        </p>
                        <Link
                          href={`/evaluations/${selectedAccount.id}`}
                          className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline"
                        >
                          Buka Evaluasi
                          <ArrowRight className="h-3 w-3" strokeWidth={2} />
                        </Link>
                      </div>
                    )}
                  </section>

                  <section className={cn(CARD_CLASS, "flex flex-col p-5")}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest-soft text-forest">
                          <Award className="h-4 w-4" strokeWidth={1.9} />
                        </span>
                        <div>
                          <h2 className="text-[16px] font-semibold text-slateink sm:text-[17px]">E-Sertifikat</h2>
                          <p className="text-[10px] text-[#7b7f85]">
                            Sertifikat elektronik trainee yang dapat diunduh dan diunggah.
                          </p>
                        </div>
                      </div>
                      <Link
                        href="/hr/certificates"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest hover:underline"
                      >
                        Kelola
                        <ArrowRight className="h-3 w-3" strokeWidth={2} />
                      </Link>
                    </div>

                    {selectedCertificate ? (
                      <>
                        <Link
                          href={`/certificates/${selectedCertificate.id}`}
                          className="mt-4 block overflow-hidden rounded-xl border border-[#e4e0d8] bg-[#f7f6f2]/40 shadow-sm transition-shadow hover:shadow-md"
                          style={{ aspectRatio: "297 / 210" }}
                          aria-label={`Lihat e-sertifikat ${selectedCertificate.trainee_name ?? selectedAccount.fullName}`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`/api/certificates/${selectedCertificate.id}/image`}
                            alt={`E-sertifikat ${selectedCertificate.trainee_name ?? selectedAccount.fullName}`}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        </Link>
                        <div className="mt-3 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slateink">
                                {selectedCertificate.trainee_name ?? selectedAccount.fullName}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-[#7b7f85]">
                                {selectedCertificate.trainee_department ?? "—"} ·{" "}
                                {selectedCertificate.certificate_number}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#7b7f85]">
                                Diterbitkan {formatDate(selectedCertificate.issued_at)}
                              </p>
                            </div>
                            <StatusPill
                              tone={selectedCertificatePublished ? "success" : "warning"}
                              dot={false}
                              className="shrink-0 px-2 py-0.5 text-[10px]"
                            >
                              {selectedCertificatePublished ? "Sudah diunggah" : "Belum diunggah"}
                            </StatusPill>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                          <Link
                            href={`/certificates/${selectedCertificate.id}`}
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-forest-soft px-4 py-2.5 text-xs font-semibold text-forest transition-colors hover:bg-[#d3eadc]"
                          >
                            <Download className="h-4 w-4" strokeWidth={1.8} />
                            Unduh Sertifikat
                          </Link>
                          <button
                            type="button"
                            onClick={() => publishCertificate(selectedCertificate.id)}
                            disabled={selectedCertificatePublished || uploadingId === selectedCertificate.id}
                            className={cn(
                              "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                              selectedCertificatePublished
                                ? "bg-[#f7f6f2] text-[#5b6264] ring-1 ring-inset ring-[#e4e0d8]"
                                : "bg-forest text-white hover:bg-[#18583a]",
                            )}
                          >
                            {uploadingId === selectedCertificate.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.9} />
                            ) : selectedCertificatePublished ? (
                              <CheckCircle2 className="h-4 w-4" strokeWidth={1.9} />
                            ) : (
                              <Upload className="h-4 w-4" strokeWidth={1.9} />
                            )}
                            {uploadingId === selectedCertificate.id
                              ? "Mengunggah..."
                              : selectedCertificatePublished
                                ? "Sudah Diunggah"
                                : "Unggah"}
                          </button>
                        </div>
                        <p className="mt-2.5 text-[10px] leading-relaxed text-[#7b7f85]">
                          {selectedCertificatePublished
                            ? "Sertifikat sudah terbit dan dapat diunduh trainee di halaman dashboard."
                            : "Tekan Unggah untuk menerbitkan sertifikat di halaman trainee."}
                        </p>
                      </>
                    ) : (
                      <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-soft text-forest">
                          <Award className="h-5 w-5" strokeWidth={1.8} />
                        </span>
                        <p className="mt-3 text-sm font-semibold text-slateink">Belum ada sertifikat terbit</p>
                        <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#7b7f85]">
                          E-sertifikat terbit otomatis setelah penyelesaian akhir ditandatangani General Manager, lalu
                          HRD mengunggahnya ke halaman trainee.
                        </p>
                      </div>
                    )}
                  </section>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
