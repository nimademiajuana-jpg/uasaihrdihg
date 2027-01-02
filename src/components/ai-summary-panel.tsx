"use client";

import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  FileSearch,
  Info,
  Loader2,
  PencilLine,
  RefreshCw,
  Scale,
  Sparkles,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ProgressBar } from "@/components/ui";
import { cn, formatDateTime } from "@/lib/format";
import type { EvidenceRef } from "@/lib/types";

export interface AiSummaryView {
  mastery_percent: number;
  mastered: string[];
  unmastered: string[];
  summary_text: string;
  evidence_refs: EvidenceRef[];
  override_notes: string;
  override_by_name: string | null;
  is_overridden: boolean;
  model: string;
  updated_at: string;
}

export function AiSummaryPanel({
  traineeId,
  summary,
  aiStale,
  canEdit,
  canGenerate,
}: {
  traineeId: number;
  summary: AiSummaryView | null;
  aiStale: boolean;
  canEdit: boolean;
  canGenerate: boolean;
}) {
  const router = useRouter();
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generateNotice, setGenerateNotice] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [masteredInput, setMasteredInput] = useState((summary?.mastered ?? []).join("\n"));
  const [unmasteredInput, setUnmasteredInput] = useState((summary?.unmastered ?? []).join("\n"));
  const [textInput, setTextInput] = useState(summary?.summary_text ?? "");
  const [notesInput, setNotesInput] = useState(summary?.override_notes ?? "");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function openOverride() {
    if (!summary) return;
    setMasteredInput(summary.mastered.join("\n"));
    setUnmasteredInput(summary.unmastered.join("\n"));
    setTextInput(summary.summary_text);
    setNotesInput(summary.override_notes ?? "");
    setFormError(null);
    setGenerateNotice(null);
    setEditing(true);
  }

  async function handleGenerate() {
    setGenerating(true);
    setGenerateError(null);
    setGenerateNotice(null);
    try {
      const response = await fetch("/api/ai-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ traineeId }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; usedFallback?: boolean; warning?: string | null; model?: string }
        | null;
      if (!response.ok || !data?.ok) {
        setGenerateError(data?.error ?? "Gagal membuat ringkasan AI.");
        return;
      }
      if (data.warning) {
        setGenerateNotice(`Fallback rule-based digunakan. ${data.warning}`);
      } else if (data.usedFallback) {
        setGenerateNotice(
          "Ringkasan dibuat dengan mesin rule-based lokal (AI_API_KEY belum dikonfigurasi). Hasil tetap tervalidasi.",
        );
      } else {
        setGenerateNotice(`Ringkasan AI berhasil dibuat dengan model ${data.model ?? "AI"}.`);
      }
      setEditing(false);
      router.refresh();
    } catch {
      setGenerateError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleOverride(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const mastered = masteredInput
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const unmastered = unmasteredInput
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (mastered.length > 12 || mastered.some((entry) => entry.length > 500)) {
      setFormError("Sudah dikuasai maksimal 12 poin dan tiap poin maksimal 500 karakter.");
      return;
    }
    if (unmastered.length > 12 || unmastered.some((entry) => entry.length > 500)) {
      setFormError("Belum dikuasai maksimal 12 poin dan tiap poin maksimal 500 karakter.");
      return;
    }
    if (textInput.trim().length < 20 || textInput.trim().length > 2000) {
      setFormError("Ringkasan naratif harus 20-2000 karakter.");
      return;
    }
    if (notesInput.trim().length < 5 || notesInput.trim().length > 1000) {
      setFormError("Catatan alasan override wajib diisi (5-1000 karakter).");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/ai-summary", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          traineeId,
          mastered,
          unmastered,
          summary_text: textInput.trim(),
          override_notes: notesInput.trim(),
        }),
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !data?.ok) {
        setFormError(data?.error ?? "Gagal menyimpan override.");
        return;
      }
      setEditing(false);
      setGenerateNotice("Override ringkasan AI tersimpan dan tercatat di audit log.");
      router.refresh();
    } catch {
      setFormError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex items-start gap-3 border-b border-line px-5 py-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ihg-soft text-ihg">
          <Sparkles className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-navy">AI Auto-Summary</h2>
            {summary ? (
              <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted ring-1 ring-inset ring-line">
                {summary.is_overridden ? "Override HRD" : summary.model}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">
            Ringkasan penguasaan dari catatan training dan item yang dicentang serta disetujui Supervisor Departemen,
            termasuk penilaian konteks permintaan kelulusan (parsial dan masa training berakhir). Tidak menentukan
            kelulusan atau penyelesaian program.
          </p>
        </div>
      </div>

      <div className="space-y-4 px-5 py-5">
        {generateNotice ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3 text-xs leading-relaxed text-sky-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
            <p className="flex-1">{generateNotice}</p>
            <button type="button" onClick={() => setGenerateNotice(null)} aria-label="Tutup pesan" className="shrink-0">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
        {generateError ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-700" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
            <span>{generateError}</span>
          </div>
        ) : null}

        {!summary ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface/60 px-5 py-7 text-center">
            <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-ihg shadow-sm">
              <Sparkles className="h-5 w-5" strokeWidth={1.8} />
            </span>
            <p className="text-sm font-semibold text-ink">Belum ada ringkasan AI untuk trainee ini</p>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted">
              {canGenerate
                ? "Buat ringkasan penguasaan berdasarkan catatan training, item yang disetujui Supervisor Departemen, dan konteks permintaan kelulusannya."
                : "Ringkasan AI dapat dibuat setelah Supervisor Departemen mengajukan permintaan kelulusan."}
            </p>
            {canEdit ? (
              <button
                type="button"
                onClick={handleGenerate}
                disabled={!canGenerate || generating}
                className="btn-primary mt-4"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menganalisis…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" strokeWidth={1.8} />
                    Buat AI Auto-Summary
                  </>
                )}
              </button>
            ) : null}
            {canEdit && !canGenerate ? (
              <p className="mt-2 text-[11px] font-medium text-amber-700">
                Tersedia setelah Supervisor Departemen mengajukan permintaan kelulusan.
              </p>
            ) : null}
          </div>
        ) : (
          <>
            {aiStale ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                <p>
                  Data checklist atau permintaan kelulusan berubah setelah ringkasan ini dibuat.{" "}
                  {canEdit ? "Gunakan Regenerate agar analisis mengikuti data terbaru." : "Minta HRD membuat ulang ringkasan."}
                </p>
              </div>
            ) : null}

            <div>
              <div className="flex items-end justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Penguasaan</p>
                <p className="text-2xl font-bold leading-none tracking-tight text-navy">
                  {summary.mastery_percent}
                  <span className="ml-0.5 text-sm font-semibold text-muted">%</span>
                </p>
              </div>
              <div className="mt-2">
                <ProgressBar value={summary.mastery_percent} tone="ihg" size="lg" />
              </div>
              <p className="mt-1.5 text-[10px] text-muted">
                Dihitung dari item yang dicentang dan disetujui Supervisor Departemen.
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Ringkasan Naratif</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">{summary.summary_text}</p>
              <p className="mt-2 text-[10px] leading-relaxed text-muted">
                Penilaian konteks permintaan kelulusan Supervisor Departemen merupakan bahan pertimbangan HRD dan
                General Manager. Angka penguasaan tetap dihitung dari item yang disetujui dan ringkasan tidak
                menentukan kelulusan atau penyelesaian program.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-ihg/15 bg-ihg-soft/50 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-ihg">
                  <CheckCircle2 className="h-4 w-4" strokeWidth={1.9} />
                  Sudah dikuasai
                </p>
                {summary.mastered.length === 0 ? (
                  <p className="mt-2 text-xs leading-relaxed text-muted">
                    Belum ada item yang dicentang dan disetujui Supervisor Departemen.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {summary.mastered.map((entry, index) => (
                      <li key={index} className="flex gap-2 text-xs leading-relaxed text-ink">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-ihg" />
                        <span>{entry}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-xl border border-amber-200/70 bg-amber-50/60 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                  <CircleAlert className="h-4 w-4" strokeWidth={1.9} />
                  Belum dikuasai
                </p>
                {summary.unmastered.length === 0 ? (
                  <p className="mt-2 text-xs leading-relaxed text-muted">
                    Tidak ada item yang belum dikuasai.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {summary.unmastered.map((entry, index) => (
                      <li key={index} className="flex gap-2 text-xs leading-relaxed text-ink">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-500" />
                        <span>{entry}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <details className="group rounded-xl border border-line bg-surface/40">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-[11px] font-semibold text-muted transition-colors hover:bg-surface/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ihg/30 [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 items-center gap-1.5">
                  <FileSearch className="h-3.5 w-3.5 shrink-0 text-navy" strokeWidth={1.9} />
                  <span className="group-open:hidden">
                    Lihat referensi bukti audit ({summary.evidence_refs.length})
                  </span>
                  <span className="hidden group-open:inline">Tutup referensi bukti audit</span>
                </span>
                <ChevronDown
                  className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180"
                  strokeWidth={2}
                />
              </summary>
              <div className="border-t border-line px-3 py-2.5">
                {summary.evidence_refs.length === 0 ? (
                  <p className="text-xs text-muted">Tidak ada bukti audit yang dirujuk oleh ringkasan ini.</p>
                ) : (
                  <ul className="space-y-2">
                    {summary.evidence_refs.map((ref) => (
                      <li
                        key={`${ref.log_id}-${ref.action}`}
                        className="flex items-start gap-3 rounded-xl border border-line bg-surface/50 px-3 py-2.5"
                      >
                        <span className="mt-0.5 shrink-0 rounded-md bg-navy px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                          log #{ref.log_id}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-medium leading-relaxed text-ink">{ref.label}</p>
                          <p className="mt-0.5 text-[10px] text-muted">
                            <span className="font-mono">{ref.action}</span> · {formatDateTime(ref.created_at)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-2 text-[10px] leading-relaxed text-muted">
                  Setiap referensi merujuk baris asli pada tabel audit log sehingga dapat ditelusuri kembali.
                </p>
              </div>
            </details>

            {summary.is_overridden ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-700">
                <p className="flex items-center gap-1.5 font-bold text-navy">
                  <Scale className="h-4 w-4" strokeWidth={1.9} />
                  Di-override oleh {summary.override_by_name ?? "HRD"}
                </p>
                <p className="mt-1">
                  <span className="font-semibold">Alasan override:</span> {summary.override_notes}
                </p>
                <p className="mt-1 text-[10px] text-muted">Terakhir diperbarui {formatDateTime(summary.updated_at)}</p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[11px] text-muted">
              <span>Diperbarui {formatDateTime(summary.updated_at)}</span>
              {canEdit ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={generating || saving || !canGenerate}
                    className="btn-secondary btn-sm"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Menganalisis…
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.9} />
                        {summary.is_overridden ? "Regenerate (hapus override)" : "Regenerate"}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => (editing ? setEditing(false) : openOverride())}
                    disabled={generating || saving}
                    className={cn(editing ? "btn-secondary btn-sm" : "btn-navy btn-sm")}
                  >
                    <PencilLine className="h-3.5 w-3.5" strokeWidth={1.9} />
                    {editing ? "Tutup Form Override" : "Override Ringkasan"}
                  </button>
                </div>
              ) : null}
            </div>

            {canEdit && editing ? (
              <form onSubmit={handleOverride} className="space-y-4 rounded-2xl border border-navy/15 bg-surface/60 p-4">
                <div>
                  <h3 className="text-sm font-bold text-navy">Override Ringkasan AI</h3>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                    Sesuaikan ringkasan penguasaan berdasarkan bukti di lapangan. Nilai asli AI tetap tersimpan dan
                    seluruh override tercatat di audit log.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="override-mastered" className="label">
                      Sudah dikuasai (satu poin per baris, maks. 12)
                    </label>
                    <textarea
                      id="override-mastered"
                      value={masteredInput}
                      onChange={(event) => setMasteredInput(event.target.value)}
                      rows={5}
                      disabled={saving}
                      className="textarea text-xs"
                      placeholder="Onboarding Umum: Orientasi Budaya & Values IHG; …"
                    />
                  </div>
                  <div>
                    <label htmlFor="override-unmastered" className="label">
                      Belum dikuasai (satu poin per baris, maks. 12)
                    </label>
                    <textarea
                      id="override-unmastered"
                      value={unmasteredInput}
                      onChange={(event) => setUnmasteredInput(event.target.value)}
                      rows={5}
                      disabled={saving}
                      className="textarea text-xs"
                      placeholder="Nama item (Area) — status — catatan training…"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="override-text" className="label">
                    Ringkasan Naratif (20-2000 karakter)
                  </label>
                  <textarea
                    id="override-text"
                    value={textInput}
                    onChange={(event) => setTextInput(event.target.value)}
                    rows={4}
                    maxLength={2000}
                    disabled={saving}
                    className="textarea text-xs"
                    required
                  />
                  <p className="mt-1 text-right text-[10px] text-muted">{textInput.trim().length}/2000</p>
                </div>

                <div>
                  <label htmlFor="override-notes" className="label">
                    Alasan Override (wajib, 5-1000 karakter)
                  </label>
                  <textarea
                    id="override-notes"
                    value={notesInput}
                    onChange={(event) => setNotesInput(event.target.value)}
                    rows={2}
                    maxLength={1000}
                    disabled={saving}
                    className="textarea text-xs"
                    placeholder="Contoh: Observasi lapangan menunjukkan konsistensi lebih baik daripada data administratif."
                    required
                  />
                </div>

                {formError ? (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700" role="alert">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
                    <span>{formError}</span>
                  </div>
                ) : null}

                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button type="button" onClick={() => setEditing(false)} disabled={saving} className="btn-secondary btn-sm">
                    Batal
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary btn-sm">
                    {saving ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Menyimpan…
                      </>
                    ) : (
                      <>
                        <Scale className="h-3.5 w-3.5" strokeWidth={1.9} />
                        Simpan Override
                      </>
                    )}
                  </button>
                </div>
              </form>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
