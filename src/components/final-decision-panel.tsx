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
import { DECISION_LABELS } from "@/lib/constants";
import { cn, formatDateTime } from "@/lib/format";
import type { Decision } from "@/lib/types";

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
  hasConfirmation,
  confirmationIsPartial,
  hrdApprovedAt,
  hrdApprovedByName,
  finalized,
  gmApprovedAt,
  gmApprovedByName,
  decision,
  notes,
  certificate,
}: {
  traineeId: number;
  viewerRole: "hrd" | "gm" | "duty_manager";
  hasConfirmation: boolean;
  confirmationIsPartial: boolean | null;
  hrdApprovedAt: string | null;
  hrdApprovedByName: string | null;
  finalized: boolean;
  gmApprovedAt: string | null;
  gmApprovedByName: string | null;
  decision: Decision | null;
  notes: string;
  certificate: { id: number; certificate_number: string; issued_at: string } | null;
}) {
  const router = useRouter();

  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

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
      const response = await fetch(`/api/evaluations/${traineeId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !data?.ok) {
        setVerifyError(data?.error ?? "Verifikasi HRD gagal.");
        return;
      }
      setVerifyOpen(false);
      setNotice("Paket berhasil diverifikasi HRD. Paket kini menunggu keputusan final General Manager.");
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
          ? `Keputusan final “${DECISION_LABELS[selected]}” tersimpan. E-sertifikat ${data.certificateNumber ?? ""} telah terbit sebelumnya dan tetap berlaku.`
          : `Keputusan final “${DECISION_LABELS[selected]}” tersimpan. E-sertifikat ${data.certificateNumber ?? ""} terbit otomatis.`,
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
          <h2 className="text-base font-bold text-navy">Verifikasi HRD &amp; Keputusan Final</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Keputusan akhir hanya dapat ditetapkan General Manager setelah HRD memverifikasi paket.
          </p>
        </div>
      </div>

      <div className="space-y-4 px-5 py-5">
        {viewerRole === "duty_manager" ? (
          <div className="rounded-xl border border-line bg-surface/70 px-3.5 py-3 text-xs leading-relaxed text-muted">
            Anda melihat proses evaluasi dalam mode hanya baca. Verifikasi HRD dan keputusan final GM dilakukan oleh
            peran terkait.
          </div>
        ) : null}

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
            title="Konfirmasi Duty Manager"
            detail={
              hasConfirmation
                ? `Paket telah dikonfirmasi dan dikirim ke HRD & GM${confirmationIsPartial ? " (parsial)" : " (lengkap)"}.`
                : "Paket belum dikonfirmasi Duty Manager."
            }
          />
          <StepRow
            state={hrdVerified ? "done" : hasConfirmation ? "active" : "pending"}
            title="Verifikasi HRD Manager"
            detail={
              hrdVerified
                ? `Diverifikasi oleh ${hrdApprovedByName ?? "HRD Manager"} pada ${formatDateTime(hrdApprovedAt)}.`
                : hasConfirmation
                  ? "Menunggu verifikasi HRD Manager sebelum dapat diputuskan GM."
                  : "Menunggu konfirmasi Duty Manager."
            }
          />
          <StepRow
            state={finalized ? "done" : hrdVerified ? "active" : "pending"}
            title="Keputusan Final General Manager"
            detail={
              finalized
                ? `${decision ? DECISION_LABELS[decision] : "Selesai"} · ${formatDateTime(gmApprovedAt)} oleh ${gmApprovedByName ?? "General Manager"}.`
                : hrdVerified
                  ? "Paket siap diputuskan General Manager."
                  : "Menunggu verifikasi HRD."
            }
          />
          <StepRow
            state={certificate ? "done" : "pending"}
            title="Penerbitan E-Sertifikat"
            detail={
              certificate
                ? `Sertifikat ${certificate.certificate_number} terbit otomatis pada ${formatDateTime(certificate.issued_at)}.`
                : "Terbit otomatis setelah keputusan final GM disimpan."
            }
            last
          />
        </ol>

        {/* Aksi HRD */}
        {viewerRole === "hrd" ? (
          <div className="border-t border-line pt-4">
            {!hasConfirmation ? (
              <div className="rounded-xl border border-line bg-surface/70 px-3.5 py-3 text-xs leading-relaxed text-muted">
                Verifikasi HRD tersedia setelah Duty Manager mengonfirmasi dan mengirim paket.
              </div>
            ) : (
              <>
                {!hrdVerified || verifyOpen ? (
                  verifyOpen ? (
                    <div className="rounded-xl border border-ihg/20 bg-ihg-soft/50 p-4">
                      <p className="text-xs font-semibold text-navy">Konfirmasi verifikasi paket?</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted">
                        Pastikan Anda telah meninjau checklist, catatan Duty Manager, dan AI Auto-Summary. Setelah
                        diverifikasi, paket diteruskan kepada General Manager untuk keputusan final.
                      </p>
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
                              Memverifikasi…
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.9} />
                              Ya, Verifikasi Paket
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setVerifyOpen(true)} className="btn-primary w-full">
                      <ShieldCheck className="h-4 w-4" strokeWidth={1.8} />
                      Verifikasi Paket untuk General Manager
                    </button>
                  )
                ) : !finalized ? (
                  <div className="flex items-start gap-2.5 rounded-xl border border-ihg/20 bg-ihg-soft px-3.5 py-3 text-xs leading-relaxed text-ihg">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
                    <div className="flex-1">
                      <p className="font-semibold">Paket sudah diverifikasi HRD.</p>
                      <p className="mt-0.5">
                        Diverifikasi {formatDateTime(hrdApprovedAt)} oleh {hrdApprovedByName ?? "HRD Manager"}. Menunggu
                        keputusan final General Manager.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyError(null);
                        setVerifyOpen(true);
                      }}
                      className="shrink-0 font-semibold underline-offset-2 hover:underline"
                    >
                      Verifikasi ulang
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
            {!hasConfirmation ? (
              <div className="rounded-xl border border-line bg-surface/70 px-3.5 py-3 text-xs leading-relaxed text-muted">
                Keputusan final tersedia setelah Duty Manager mengonfirmasi paket dan HRD memverifikasinya.
              </div>
            ) : !hrdVerified ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
                Menunggu verifikasi HRD Manager. Keputusan final GM terkunci hingga HRD memverifikasi paket.
              </div>
            ) : showDecisionForm ? (
              <div className="space-y-4">
                {finalized ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
                    Anda sedang meninjau ulang keputusan final yang sudah ditetapkan. Perubahan keputusan akan tercatat di
                    audit log; e-sertifikat yang sudah terbit tetap berlaku.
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
                        Menyimpan Keputusan…
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" strokeWidth={1.9} />
                        {finalized ? "Simpan Perubahan Keputusan" : "Tetapkan Keputusan Final"}
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] leading-relaxed text-muted">
                  Saat keputusan final disimpan, sistem otomatis menerbitkan e-sertifikat sesuai template properti dan
                  mengunci checklist serta tinjauan trainee.
                </p>
              </div>
            ) : finalized ? (
              <div className="rounded-xl border border-ihg/20 bg-ihg-soft/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ihg">Keputusan final telah ditetapkan</p>
                  <StatusPill tone={DECISION_PILL_TONE[decision ?? ""] ?? "neutral"}>
                    {decision ? DECISION_LABELS[decision] : "Selesai"}
                  </StatusPill>
                </div>
                <p className="mt-1.5 text-[11px] text-ihg">
                  Ditetapkan {formatDateTime(gmApprovedAt)} oleh {gmApprovedByName ?? "General Manager"}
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
