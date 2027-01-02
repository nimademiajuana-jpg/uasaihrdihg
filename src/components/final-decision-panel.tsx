"use client";

import {
  AlertCircle,
  Award,
  CheckCircle2,
  Circle,
  Clock3,
  FileCheck2,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusPill } from "@/components/ui";
import { DECISION_LABELS, ROLE_LABELS } from "@/lib/constants";
import { cn, formatDate, formatDateTime } from "@/lib/format";
import type { Decision, JourneyConfirmation } from "@/lib/types";

const DECISION_OPTIONS: Array<{
  value: Decision;
  description: string;
  activeClass: string;
  idleClass: string;
  icon: typeof Award;
}> = [
  {
    value: "lanjut_kontrak",
    description: "Trainee menunjukkan kesiapan dan direkomendasikan melanjutkan kontrak.",
    activeClass: "border-ihg bg-ihg text-white shadow-sm",
    idleClass: "border-line bg-white hover:border-ihg/50 hover:bg-ihg-soft/40",
    icon: FileCheck2,
  },
  {
    value: "perpanjang_probation",
    description: "Diperlukan perpanjangan masa probation untuk menutup gap kompetensi.",
    activeClass: "border-amber-500 bg-amber-500 text-white shadow-sm",
    idleClass: "border-line bg-white hover:border-amber-300 hover:bg-amber-50/60",
    icon: Clock3,
  },
  {
    value: "tidak_dilanjutkan",
    description: "Trainee belum memenuhi standar program Learning Journey.",
    activeClass: "border-red-600 bg-red-600 text-white shadow-sm",
    idleClass: "border-line bg-white hover:border-red-300 hover:bg-red-50/60",
    icon: XCircle,
  },
];

const DECISION_PILL_TONE: Record<string, "success" | "warning" | "danger"> = {
  lanjut_kontrak: "success",
  perpanjang_probation: "warning",
  tidak_dilanjutkan: "danger",
};

function StepRow({
  state,
  title,
  detail,
  last,
}: {
  state: "done" | "active" | "pending";
  title: string;
  detail: string;
  last?: boolean;
}) {
  return (
    <li className="flex gap-3">
      <div className="flex flex-col items-center">
        <span
          className={cn(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
            state === "done"
              ? "bg-ihg text-white"
              : state === "active"
                ? "bg-amber-100 text-amber-700 ring-2 ring-amber-200"
                : "bg-surface text-slate-400 ring-1 ring-inset ring-line",
          )}
        >
          {state === "done" ? (
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.2} />
          ) : state === "active" ? (
            <Clock3 className="h-3.5 w-3.5" strokeWidth={2.1} />
          ) : (
            <Circle className="h-2.5 w-2.5" strokeWidth={2.2} />
          )}
        </span>
        {!last ? <span className={cn("my-1 w-px flex-1", state === "done" ? "bg-ihg/40" : "bg-line")} /> : null}
      </div>
      <div className={cn("min-w-0", last ? "" : "pb-3.5")}>
        <p className={cn("text-xs font-bold", state === "pending" ? "text-muted" : "text-navy")}>{title}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{detail}</p>
      </div>
    </li>
  );
}

export function FinalDecisionPanel({
  traineeId,
  viewerRole,
  confirmation,
  trainingStartDate,
  trainingEndDate,
  hrdApprovedAt,
  hrdApprovedByName,
  hrdNote,
  finalized,
  gmApprovedAt,
  gmApprovedByName,
  decision,
  notes,
  certificate,
}: {
  traineeId: number;
  viewerRole: "hrd" | "gm";
  confirmation: JourneyConfirmation | null;
  trainingStartDate?: string | null;
  trainingEndDate?: string | null;
  hrdApprovedAt: string | null;
  hrdApprovedByName: string | null;
  hrdNote: string;
  finalized: boolean;
  gmApprovedAt: string | null;
  gmApprovedByName: string | null;
  decision: Decision | null;
  notes: string;
  certificate: { id: number; certificate_number: string; issued_at: string } | null;
}) {
  const router = useRouter();
  const hasConfirmation = confirmation !== null;
  const confirmationIsPartial = confirmation ? confirmation.is_partial === 1 : null;
  const confirmerRole = confirmation?.confirmer_role
    ? ROLE_LABELS[confirmation.confirmer_role] ?? confirmation.confirmer_role
    : "Supervisor Departemen";
  const confirmationDate = confirmation?.confirmed_at ?? "";

  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [hrdNoteInput, setHrdNoteInput] = useState(hrdNote);

  const [decisionOpen, setDecisionOpen] = useState(false);
  const [selected, setSelected] = useState<Decision | null>(decision);
  const [notesInput, setNotesInput] = useState(notes);
  const [deciding, setDeciding] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hrdVerified = Boolean(hrdApprovedAt);
  const showDecisionForm = viewerRole === "gm" && hasConfirmation && hrdVerified && (!finalized || decisionOpen);

  async function handleVerify() {
    setVerifying(true);
    setVerifyError(null);
    try {
      const note = hrdNoteInput.trim();
      const response = await fetch(`/api/evaluations/${traineeId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !data?.ok) {
        setVerifyError(data?.error ?? "Persetujuan HRD gagal.");
        return;
      }
      setHrdNoteInput(note);
      setVerifyOpen(false);
      setNotice(
        note
          ? "Permintaan kelulusan berhasil disetujui HRD. Catatan HRD untuk General Manager telah disimpan."
          : "Permintaan kelulusan berhasil disetujui HRD. Permintaan kini menunggu tanda tangan akhir General Manager.",
      );
      router.refresh();
    } catch {
      setVerifyError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleDecision() {
    setDecisionError(null);
    if (!selected) {
      setDecisionError("Pilih salah satu keputusan akhir terlebih dahulu.");
      return;
    }
    setDeciding(true);
    try {
      const response = await fetch(`/api/evaluations/${traineeId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: selected, notes: notesInput }),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            error?: string;
            certificateId?: number;
            certificateNumber?: string;
            certificateAlreadyExisted?: boolean;
          }
        | null;
      if (!response.ok || !data?.ok) {
        setDecisionError(data?.error ?? "Keputusan final gagal disimpan.");
        return;
      }
      setDecisionOpen(false);
      setNotice(
        data.certificateAlreadyExisted
          ? `Keputusan final “${DECISION_LABELS[selected]}” telah ditandatangani dan tersimpan. E-sertifikat ${data.certificateNumber ?? ""} telah terbit sebelumnya dan tetap berlaku.`
          : `Keputusan final “${DECISION_LABELS[selected]}” telah ditandatangani dan tersimpan. E-sertifikat ${data.certificateNumber ?? ""} terbit otomatis dan menunggu diunggah HRD ke halaman trainee.`,
      );
      router.refresh();
    } catch {
      setDecisionError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setDeciding(false);
    }
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex items-start gap-3 border-b border-line px-5 py-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-navy">
          <ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold text-navy">
            {viewerRole === "gm" ? "Tanda Tangan Akhir General Manager" : "Persetujuan HRD & Tanda Tangan Akhir"}
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            {viewerRole === "gm"
              ? "Tinjau ringkasan akhir trainee dan catatan HRD, lalu tetapkan keputusan final sebagai tanda tangan terakhir General Manager."
              : "HRD menyetujui permintaan kelulusan Supervisor Departemen dan dapat menuliskan catatan yang akan dibaca General Manager sebelum keputusan final."}
          </p>
        </div>
      </div>

      <div className="space-y-4 px-5 py-5">
        {notice ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-ihg/20 bg-ihg-soft px-3.5 py-3 text-xs leading-relaxed text-ihg">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
            <p className="flex-1">{notice}</p>
            <button type="button" onClick={() => setNotice(null)} className="shrink-0 font-semibold underline-offset-2 hover:underline">
              Tutup
            </button>
          </div>
        ) : null}

        <ol>
          <StepRow
            state={hasConfirmation ? "done" : "pending"}
            title="Permintaan Kelulusan Supervisor"
            detail={
              hasConfirmation
                ? `Permintaan ${confirmationIsPartial ? "parsial" : "lengkap"} diajukan ${formatDateTime(confirmationDate)} oleh ${confirmation?.confirmer_name ?? "Supervisor Departemen"} (${confirmerRole}).`
                : "Belum ada permintaan kelulusan dari Supervisor Departemen."
            }
          />
          <StepRow
            state={hrdVerified ? "done" : hasConfirmation ? "active" : "pending"}
            title="Persetujuan HRD"
            detail={
              hrdVerified
                ? `Disetujui oleh ${hrdApprovedByName ?? "HRD"} pada ${formatDateTime(hrdApprovedAt)}.`
                : hasConfirmation
                  ? "Menunggu persetujuan HRD agar permintaan dapat diputuskan General Manager."
                  : "Menunggu Supervisor Departemen mengajukan permintaan kelulusan."
            }
          />
          <StepRow
            state={finalized ? "done" : hrdVerified ? "active" : "pending"}
            title="Tanda Tangan Akhir General Manager"
            detail={
              finalized
                ? `${decision ? DECISION_LABELS[decision] : "Selesai"} · Ditandatangani ${formatDateTime(gmApprovedAt)} oleh ${gmApprovedByName ?? "General Manager"}.`
                : hrdVerified
                  ? "Permintaan siap ditandatangani General Manager."
                  : "Menunggu persetujuan HRD."
            }
          />
          <StepRow
            state={certificate ? "done" : "pending"}
            title="Penerbitan E-Sertifikat"
            detail={
              certificate
                ? `Sertifikat ${certificate.certificate_number} terbit otomatis pada ${formatDateTime(certificate.issued_at)} dan dapat diunggah HRD ke halaman trainee.`
                : "Terbit otomatis setelah keputusan final GM ditandatangani."
            }
            last
          />
        </ol>

        {confirmation ? (
          <div
            className={cn(
              "rounded-xl border px-3.5 py-3 text-xs leading-relaxed",
              confirmationIsPartial
                ? "border-amber-200 bg-amber-50/70 text-amber-900"
                : "border-line bg-surface/70 text-muted",
            )}
          >
            <p className="font-semibold text-navy">Permintaan Kelulusan Supervisor Departemen</p>
            <p className="mt-1">
              Diajukan {formatDateTime(confirmation.confirmed_at)} oleh{" "}
              {confirmation.confirmer_name ?? "Supervisor Departemen"} ({confirmerRole}) ·{" "}
              {confirmation.approved_count}/{confirmation.total_items} item disetujui ·{" "}
              {confirmation.filled_count}/{confirmation.total_items} item terisi ·{" "}
              <span className="font-semibold">{confirmationIsPartial ? "Parsial" : "Lengkap"}</span>
            </p>
            {confirmation.note ? (
              <p className="mt-1">
                <span className="font-semibold">Alasan / catatan:</span> “{confirmation.note}”
              </p>
            ) : null}
            {trainingStartDate || trainingEndDate ? (
              <p className="mt-1">
                <span className="font-semibold">Masa training:</span>{" "}
                {trainingStartDate ? formatDate(trainingStartDate) : "—"} s.d.{" "}
                {trainingEndDate ? formatDate(trainingEndDate) : "—"}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Aksi HRD */}
        {viewerRole === "hrd" ? (
          <div className="border-t border-line pt-4">
            {!hasConfirmation ? (
              <div className="rounded-xl border border-line bg-surface/70 px-3.5 py-3 text-xs leading-relaxed text-muted">
                Persetujuan HRD tersedia setelah Supervisor Departemen mengajukan permintaan kelulusan melalui ruang
                tinjauan.
              </div>
            ) : (
              <>
                {!hrdVerified || verifyOpen ? (
                  verifyOpen ? (
                    <div className="rounded-xl border border-ihg/20 bg-ihg-soft/50 p-4">
                      <p className="text-xs font-semibold text-navy">Setujui permintaan kelulusan ini?</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted">
                        Pastikan Anda telah meninjau checklist, catatan Supervisor Departemen, kondisi parsial atau masa
                        training, dan AI Auto-Summary. Setelah disetujui, permintaan diteruskan kepada General Manager
                        untuk tanda tangan akhir.
                      </p>
                      <div className="mt-3">
                        <label htmlFor="hrd-note" className="label">
                          Catatan untuk General Manager{" "}
                          <span className="font-normal normal-case tracking-normal">(opsional)</span>
                        </label>
                        <textarea
                          id="hrd-note"
                          value={hrdNoteInput}
                          onChange={(event) => setHrdNoteInput(event.target.value)}
                          maxLength={1000}
                          rows={3}
                          disabled={verifying}
                          placeholder="Tuliskan pertimbangan atau rekomendasi HRD untuk dibaca General Manager…"
                          className="textarea"
                        />
                        <p className="mt-1 text-right text-[11px] text-muted">{hrdNoteInput.length}/1000</p>
                      </div>
                      {verifyError ? (
                        <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700" role="alert">
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                          <span>{verifyError}</span>
                        </div>
                      ) : null}
                      <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <button type="button" onClick={() => setVerifyOpen(false)} disabled={verifying} className="btn-secondary btn-sm">
                          Batal
                        </button>
                        <button type="button" onClick={handleVerify} disabled={verifying} className="btn-primary btn-sm">
                          {verifying ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Menyimpan persetujuan…
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.9} />
                              Ya, Setujui Permintaan
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyError(null);
                        setHrdNoteInput(hrdNote);
                        setVerifyOpen(true);
                      }}
                      className="btn-primary w-full"
                    >
                      <ShieldCheck className="h-4 w-4" strokeWidth={1.8} />
                      Setujui Permintaan Kelulusan
                    </button>
                  )
                ) : !finalized ? (
                  <div className="flex items-start gap-2.5 rounded-xl border border-ihg/20 bg-ihg-soft px-3.5 py-3 text-xs leading-relaxed text-ihg">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
                    <div className="flex-1">
                      <p className="font-semibold">Permintaan sudah disetujui HRD.</p>
                      <p className="mt-0.5">
                        Disetujui {formatDateTime(hrdApprovedAt)} oleh {hrdApprovedByName ?? "HRD"}. Menunggu tanda
                        tangan akhir General Manager.
                      </p>
                      <p className="mt-1 text-[11px] italic text-ihg/85">
                        {hrdNote ? `Catatan untuk GM: “${hrdNote}”` : "Tidak ada catatan tambahan untuk General Manager."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyError(null);
                        setHrdNoteInput(hrdNote);
                        setVerifyOpen(true);
                      }}
                      className="shrink-0 font-semibold underline-offset-2 hover:underline"
                    >
                      Setujui ulang
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : null}

        {/* Keputusan GM */}
        {viewerRole === "gm" ? (
          <div className="border-t border-line pt-4">
            {hrdVerified ? (
              <div className="mb-4 rounded-xl border border-forest/20 bg-forest-soft/40 p-4">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4 text-forest" strokeWidth={1.9} />
                  <p className="text-xs font-semibold text-forest">Catatan dari HRD</p>
                </div>
                <p className="mt-1 text-[11px] text-[#5b6264]">
                  Disetujui oleh{" "}
                  <span className="font-semibold text-slateink">{hrdApprovedByName ?? "HRD"}</span> pada{" "}
                  {formatDateTime(hrdApprovedAt)}
                </p>
                {hrdNote ? (
                  <blockquote className="mt-2 border-l-2 border-forest/40 pl-3 text-xs leading-relaxed text-slateink">
                    “{hrdNote}”
                  </blockquote>
                ) : (
                  <p className="mt-2 text-[11px] italic text-[#7b7f85]">
                    HRD tidak menambahkan catatan khusus untuk keputusan ini.
                  </p>
                )}
              </div>
            ) : null}
            {!hasConfirmation ? (
              <div className="rounded-xl border border-line bg-surface/70 px-3.5 py-3 text-xs leading-relaxed text-muted">
                Tanda tangan akhir tersedia setelah Supervisor Departemen mengajukan permintaan kelulusan dan HRD
                menyetujuinya.
              </div>
            ) : !hrdVerified ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
                Menunggu persetujuan HRD. Tanda tangan akhir GM terkunci hingga HRD menyetujui permintaan kelulusan
                Supervisor Departemen.
              </div>
            ) : showDecisionForm ? (
              <div className="space-y-4">
                {finalized ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
                    Anda sedang meninjau ulang keputusan final yang sudah ditandatangani. Perubahan keputusan akan
                    tercatat di audit log; e-sertifikat yang sudah terbit tetap berlaku.
                  </div>
                ) : null}
                <div>
                  <p className="label" id="decision-label">
                    Keputusan Akhir
                  </p>
                  <div className="grid gap-2" role="group" aria-labelledby="decision-label">
                    {DECISION_OPTIONS.map((option) => {
                      const active = selected === option.value;
                      const Icon = option.icon;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSelected(option.value)}
                          disabled={deciding}
                          className={cn(
                            "flex items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ihg/40 disabled:cursor-wait",
                            active ? option.activeClass : option.idleClass,
                          )}
                        >
                          <Icon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
                          <span className="min-w-0">
                            <span className="block text-sm font-bold leading-tight">{DECISION_LABELS[option.value]}</span>
                            <span className={cn("mt-0.5 block text-[11px] leading-snug", active ? "text-white/85" : "text-muted")}>
                              {option.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label htmlFor="decision-notes" className="label">
                    Catatan Keputusan <span className="font-normal normal-case tracking-normal">(opsional)</span>
                  </label>
                  <textarea
                    id="decision-notes"
                    value={notesInput}
                    onChange={(event) => setNotesInput(event.target.value)}
                    maxLength={1200}
                    rows={3}
                    disabled={deciding}
                    placeholder="Tuliskan pertimbangan keputusan final untuk arsip HRD…"
                    className="textarea"
                  />
                  <p className="mt-1 text-right text-[11px] text-muted">{notesInput.length}/1200</p>
                </div>

                {decisionError ? (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700" role="alert">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                    <span>{decisionError}</span>
                  </div>
                ) : null}

                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  {finalized ? (
                    <button type="button" onClick={() => setDecisionOpen(false)} disabled={deciding} className="btn-secondary btn-sm">
                      Batal
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleDecision}
                    disabled={deciding || !selected}
                    className={cn(
                      "btn-primary btn-sm",
                      selected === "tidak_dilanjutkan" && "bg-red-600 hover:bg-red-700",
                      selected === "perpanjang_probation" && "bg-amber-600 hover:bg-amber-700",
                    )}
                  >
                    {deciding ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Menandatangani Keputusan…
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" strokeWidth={1.9} />
                        {finalized ? "Simpan Perubahan Keputusan" : "Tetapkan & Tandatangani Keputusan Final"}
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] leading-relaxed text-muted">
                  Saat keputusan final ditandatangani, sistem otomatis menerbitkan e-sertifikat sesuai template properti;
                  sertifikat tampil di halaman trainee setelah diunggah HRD melalui menu Verifikasi. Keputusan final
                  juga mengunci checklist serta tinjauan trainee.
                </p>
              </div>
            ) : finalized ? (
              <div className="rounded-xl border border-ihg/20 bg-ihg-soft/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ihg">Keputusan final telah ditandatangani</p>
                  <StatusPill tone={DECISION_PILL_TONE[decision ?? ""] ?? "neutral"}>
                    {decision ? DECISION_LABELS[decision] : "Selesai"}
                  </StatusPill>
                </div>
                <p className="mt-1.5 text-[11px] text-ihg">
                  Ditandatangani {formatDateTime(gmApprovedAt)} oleh {gmApprovedByName ?? "General Manager"}
                  {notes ? ` · “${notes}”` : ""}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(decision);
                    setNotesInput(notes);
                    setDecisionError(null);
                    setDecisionOpen(true);
                  }}
                  className="btn-secondary btn-sm mt-3"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.9} />
                  Tinjau Ulang Keputusan
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* E-Sertifikat */}
        {certificate ? (
          <div className="rounded-xl border border-ihg/20 bg-ihg-soft/60 p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-ihg shadow-sm">
                <Award className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-navy">E-Sertifikat telah terbit</p>
                <p className="mt-0.5 font-mono text-[11px] font-semibold text-ihg">{certificate.certificate_number}</p>
                <p className="mt-0.5 text-[11px] text-muted">Diterbitkan {formatDateTime(certificate.issued_at)}</p>
              </div>
            </div>
            <Link href={`/certificates/${certificate.id}`} className="btn-primary btn-sm mt-3 w-full">
              <Award className="h-3.5 w-3.5" strokeWidth={1.8} />
              Lihat &amp; Cetak E-Sertifikat
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
