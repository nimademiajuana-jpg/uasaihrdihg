"use client";

import {
  AlertCircle,
  Award,
  CheckCircle2,
  Circle,
  Clock3,
  FileCheck2,
  Loader2,
  PenLine,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusPill } from "@/components/ui";
import { ROLE_LABELS } from "@/lib/constants";
import { cn, formatDate, formatDateTime } from "@/lib/format";
import type { JourneyConfirmation } from "@/lib/types";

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

  const [signOpen, setSignOpen] = useState(false);
  const [signing, setSigning] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const hrdVerified = Boolean(hrdApprovedAt);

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

  async function handleSign() {
    setSignError(null);
    setSigning(true);
    try {
      const response = await fetch(`/api/evaluations/${traineeId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !data?.ok) {
        setSignError(data?.error ?? "Tanda tangan akhir gagal disimpan.");
        return;
      }
      setSignOpen(false);
      setNotice("Penyelesaian akhir berhasil ditandatangani. Trainee telah dinyatakan selesai.");
      router.refresh();
    } catch {
      setSignError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSigning(false);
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
            {viewerRole === "gm" ? "Tanda Tangan Akhir" : "Persetujuan HRD & Tanda Tangan Akhir"}
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            {viewerRole === "gm"
              ? "Tinjau catatan HRD, lalu tanda tangani penyelesaian akhir trainee."
              : "HRD menyetujui permintaan kelulusan Supervisor Departemen dan dapat menuliskan catatan yang akan dibaca General Manager sebelum tanda tangan akhir."}
          </p>
        </div>
      </div>

      <div className="space-y-4 px-5 py-5">
        {notice ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-ihg/20 bg-ihg-soft px-3.5 py-3 text-xs leading-relaxed text-ihg">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.9} />
            <p className="flex-1">{notice}</p>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="shrink-0 font-semibold underline-offset-2 hover:underline"
            >
              Tutup
            </button>
          </div>
        ) : null}

        {viewerRole === "gm" ? (
          <>
            {hrdVerified ? (
              <div className="rounded-xl border border-forest/20 bg-forest-soft/40 p-4">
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
                    HRD tidak menambahkan catatan khusus.
                  </p>
                )}
              </div>
            ) : null}

            {finalized ? (
              <div className="rounded-xl border border-ihg/20 bg-ihg-soft/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ihg">Penyelesaian akhir telah ditandatangani</p>
                  <StatusPill tone="success">Selesai</StatusPill>
                </div>
                <p className="mt-1.5 text-[11px] text-ihg">
                  Ditandatangani {formatDateTime(gmApprovedAt)} oleh {gmApprovedByName ?? "General Manager"}
                </p>
              </div>
            ) : hrdVerified ? (
              <div className="border-t border-line pt-4">
                {signOpen ? (
                  <div className="rounded-xl border border-ihg/20 bg-ihg-soft/50 p-4">
                    <p className="text-xs font-semibold text-navy">Tandatangani penyelesaian akhir?</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted">
                      Tanda tangan ini menandai trainee selesai dan tidak dapat dibatalkan. Pastikan ringkasan akhir
                      dan catatan HRD sudah ditinjau.
                    </p>
                    {signError ? (
                      <div
                        className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
                        role="alert"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                        <span>{signError}</span>
                      </div>
                    ) : null}
                    <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        onClick={() => setSignOpen(false)}
                        disabled={signing}
                        className="btn-secondary btn-sm"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleSign}
                        disabled={signing}
                        className="btn-primary btn-sm"
                      >
                        {signing ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Menandatangani…
                          </>
                        ) : (
                          <>
                            <PenLine className="h-3.5 w-3.5" strokeWidth={1.9} />
                            Ya, Tandatangani
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSignError(null);
                      setSignOpen(true);
                    }}
                    className="btn-primary w-full"
                  >
                    <PenLine className="h-4 w-4" strokeWidth={1.8} />
                    Tandatangani Penyelesaian Akhir
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
                Menunggu persetujuan HRD sebelum tanda tangan akhir dapat dilakukan.
              </div>
            )}
          </>
        ) : (
          <>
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
                      ? "Menunggu persetujuan HRD agar permintaan dapat diteruskan kepada General Manager."
                      : "Menunggu Supervisor Departemen mengajukan permintaan kelulusan."
                }
              />
              <StepRow
                state={finalized ? "done" : hrdVerified ? "active" : "pending"}
                title="Tanda Tangan Akhir General Manager"
                detail={
                  finalized
                    ? `Ditandatangani ${formatDateTime(gmApprovedAt)} oleh ${gmApprovedByName ?? "General Manager"}.`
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
                    : "Terbit otomatis setelah tanda tangan akhir General Manager."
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
                          Pastikan Anda telah meninjau checklist, catatan Supervisor Departemen, kondisi parsial atau
                          masa training, dan AI Auto-Summary. Setelah disetujui, permintaan diteruskan kepada General
                          Manager untuk tanda tangan akhir.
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
                            placeholder="Tuliskan catatan HRD untuk dibaca General Manager…"
                            className="textarea"
                          />
                          <p className="mt-1 text-right text-[11px] text-muted">{hrdNoteInput.length}/1000</p>
                        </div>
                        {verifyError ? (
                          <div
                            className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700"
                            role="alert"
                          >
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                            <span>{verifyError}</span>
                          </div>
                        ) : null}
                        <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                          <button
                            type="button"
                            onClick={() => setVerifyOpen(false)}
                            disabled={verifying}
                            className="btn-secondary btn-sm"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={handleVerify}
                            disabled={verifying}
                            className="btn-primary btn-sm"
                          >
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

            {finalized ? (
              <div className="rounded-xl border border-ihg/20 bg-ihg-soft/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ihg">Penyelesaian akhir telah ditandatangani</p>
                  <StatusPill tone="success">Selesai</StatusPill>
                </div>
                <p className="mt-1.5 text-[11px] text-ihg">
                  Ditandatangani {formatDateTime(gmApprovedAt)} oleh {gmApprovedByName ?? "General Manager"}
                </p>
              </div>
            ) : null}

            {certificate ? (
              <div className="rounded-xl border border-ihg/20 bg-ihg-soft/60 p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-ihg shadow-sm">
                    <Award className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-navy">E-Sertifikat telah terbit</p>
                    <p className="mt-0.5 font-mono text-[11px] font-semibold text-ihg">
                      {certificate.certificate_number}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Diterbitkan {formatDateTime(certificate.issued_at)}
                    </p>
                  </div>
                </div>
                <Link href={`/certificates/${certificate.id}`} className="btn-primary btn-sm mt-3 w-full">
                  <Award className="h-3.5 w-3.5" strokeWidth={1.8} />
                  Lihat &amp; Cetak E-Sertifikat
                </Link>
              </div>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
