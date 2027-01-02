import { ArrowLeft, ClipboardList, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AiSummaryPanel, type AiSummaryView } from "@/components/ai-summary-panel";
import { AuditTrail } from "@/components/audit-trail";
import { ChecklistRecap } from "@/components/checklist-recap";
import { FinalDecisionPanel } from "@/components/final-decision-panel";
import { MiniProgress, PageHeader, StatusPill } from "@/components/ui";
import { requireOpsPage } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants";
import { cn, formatDate } from "@/lib/format";
import { getTraineeAuditLogs, getTraineeOverview } from "@/lib/queries";
import { LEADERSHIP_ROLES, type EvidenceRef } from "@/lib/types";

export const metadata: Metadata = { title: "Evaluasi Trainee" };

function parseJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function hasTrainingPeriodEnded(endDate: string | null): boolean {
  if (!endDate) return false;
  const endedAt = new Date(`${endDate.slice(0, 10)}T23:59:59`).getTime();
  return !Number.isNaN(endedAt) && endedAt < Date.now();
}

function SummaryItems({ title, items, tone }: { title: string; items: string[]; tone: "forest" | "amber" }) {
  if (items.length === 0) return null;
  return (
    <div className={tone === "forest" ? "rounded-xl bg-forest-soft/50 p-3.5" : "rounded-xl bg-amber-50 p-3.5"}>
      <p
        className={
          tone === "forest"
            ? "text-[10px] font-semibold uppercase tracking-wider text-forest"
            : "text-[10px] font-semibold uppercase tracking-wider text-amber-700"
        }
      >
        {title}
      </p>
      <ul
        className={
          tone === "forest"
            ? "mt-2 space-y-1.5 text-xs leading-relaxed text-[#334155]"
            : "mt-2 space-y-1.5 text-xs leading-relaxed text-[#5b4a2f]"
        }
      >
        {items.map((item, index) => (
          <li key={`${item}-${index}`} className="flex gap-2">
            <span
              className={
                tone === "forest"
                  ? "mt-[7px] h-1 w-1 shrink-0 rounded-full bg-forest"
                  : "mt-[7px] h-1 w-1 shrink-0 rounded-full bg-amber-500"
              }
              aria-hidden="true"
            />
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function EvaluationPage({
  params,
}: {
  params: Promise<{ traineeId: string }>;
}) {
  const user = await requireOpsPage(LEADERSHIP_ROLES);
  const { traineeId: traineeParam } = await params;
  const traineeId = Number(traineeParam);
  if (!Number.isInteger(traineeId) || traineeId <= 0) notFound();

  const overview = await getTraineeOverview(traineeId);
  if (!overview || overview.trainee.propertyId !== user.propertyId) notFound();

  const { counts, latestConfirmation, finalDecision, certificate, aiSummary } = overview;
  const aiView: AiSummaryView | null = aiSummary
    ? {
        mastery_percent: aiSummary.readiness_score,
        mastered: parseJsonArray<string>(aiSummary.strengths_json),
        unmastered: parseJsonArray<string>(aiSummary.gaps_json),
        summary_text: aiSummary.summary_text,
        evidence_refs: parseJsonArray<EvidenceRef>(aiSummary.evidence_refs_json),
        override_notes: aiSummary.override_notes ?? "",
        override_by_name: aiSummary.override_by_name ?? null,
        is_overridden: aiSummary.is_overridden === 1,
        model: aiSummary.model,
        updated_at: aiSummary.updated_at,
      }
    : null;

  if (user.role === "gm") {
    if (!finalDecision?.hrd_approved_at && !finalDecision?.gm_approved_at) notFound();

    return (
      <div>
        <PageHeader
          eyebrow={`Penyelesaian Akhir Trainee · ${ROLE_LABELS[user.role]}`}
          title={overview.trainee.fullName}
          description={
            <>
              <span className="font-mono text-xs">{overview.trainee.username}</span> · Departemen{" "}
              {overview.trainee.department} · Cohort {overview.trainee.cohort ?? "—"} · {overview.property.hotel_name}
            </>
          }
          actions={
            <Link href="/dashboard" className="btn-secondary">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
              Kembali ke Dashboard
            </Link>
          }
        />

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
          <section className="card min-w-0 overflow-hidden">
            <div className="flex items-start gap-3 border-b border-line px-5 py-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ihg-soft text-ihg">
                <Sparkles className="h-[18px] w-[18px]" strokeWidth={1.8} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold text-navy">Ringkasan Akhir Trainee</h2>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                  Ringkasan penguasaan dan perkembangan belajar trainee.
                </p>
              </div>
            </div>

            <div className="space-y-4 px-5 py-5">
              {aiView ? (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="section-label mb-1">Penguasaan</p>
                      <p className="flex items-baseline gap-1.5">
                        <span className="text-4xl font-bold tracking-tight text-navy">
                          {aiView.mastery_percent}
                        </span>
                        <span className="text-sm font-semibold text-muted">%</span>
                      </p>
                    </div>
                    <p className="text-xs font-medium text-muted">
                      {counts.approved}/{counts.total} item disetujui Supervisor
                    </p>
                  </div>

                  <p className="text-sm leading-relaxed text-slateink">
                    {aiView.summary_text || "Ringkasan naratif belum tersedia."}
                  </p>

                  {aiView.mastered.length > 0 || aiView.unmastered.length > 0 ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <SummaryItems title="Sudah dikuasai" items={aiView.mastered} tone="forest" />
                      <SummaryItems title="Belum dikuasai" items={aiView.unmastered} tone="amber" />
                    </div>
                  ) : null}

                  <p className="text-[11px] text-muted">
                    {aiView.is_overridden ? "Disunting HRD" : "AI Auto-Summary"} · Diperbarui{" "}
                    {formatDate(aiView.updated_at)}
                  </p>
                </>
              ) : (
                <p className="text-sm leading-relaxed text-muted">
                  Belum ada ringkasan akhir. Silakan hubungi HRD bila ringkasan belum tersedia.
                </p>
              )}
            </div>
          </section>

          <div className="min-w-0 xl:sticky xl:top-20 xl:self-start">
            <FinalDecisionPanel
              traineeId={traineeId}
              viewerRole="gm"
              confirmation={latestConfirmation}
              trainingStartDate={overview.trainee.trainingStartDate}
              trainingEndDate={overview.trainee.trainingEndDate}
              hrdApprovedAt={finalDecision?.hrd_approved_at ?? null}
              hrdApprovedByName={finalDecision?.hrd_name ?? null}
              hrdNote={finalDecision?.hrd_note ?? ""}
              finalized={overview.finalized}
              gmApprovedAt={finalDecision?.gm_approved_at ?? null}
              gmApprovedByName={finalDecision?.gm_name ?? null}
              certificate={null}
            />
          </div>
        </div>
      </div>
    );
  }

  const logs = await getTraineeAuditLogs(traineeId, 80);
  const canEdit = user.role === "hrd" || user.role === "hrd_staff";
  const trainingPeriodEnded = hasTrainingPeriodEnded(overview.trainee.trainingEndDate);

  return (
    <div>
      <PageHeader
        eyebrow={`Evaluasi Trainee · ${ROLE_LABELS[user.role]}`}
        title={overview.trainee.fullName}
        description={
          <>
            <span className="font-mono text-xs">{overview.trainee.username}</span> · Departemen{" "}
            {overview.trainee.department} · Cohort {overview.trainee.cohort ?? "—"} · {overview.property.hotel_name}
          </>
        }
        actions={
          <Link href={`/reviews?trainee=${traineeId}`} className="btn-secondary">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
            <ClipboardList className="h-4 w-4" strokeWidth={1.8} />
            Lihat Ruang Tinjauan
          </Link>
        }
      />

      {/* Ringkasan status */}
      <section className="card mb-5 grid gap-0 divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
        <div className="p-4 sm:p-5">
          <p className="section-label mb-2">Checklist</p>
          <MiniProgress filled={counts.filled} approved={counts.approved} total={counts.total} />
          <p className="mt-2 text-[11px] text-muted">
            {counts.revision} revisi · {counts.incomplete} belum lengkap · {counts.pending} menunggu tinjauan ·{" "}
            {counts.draft} draft
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="section-label mb-2">Permintaan Kelulusan Supervisor</p>
          {latestConfirmation ? (
            <>
              <StatusPill tone={latestConfirmation.is_partial === 1 ? "warning" : "success"}>
                {latestConfirmation.is_partial === 1 ? "Permintaan parsial" : "Permintaan lengkap"}
              </StatusPill>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                {latestConfirmation.approved_count}/{latestConfirmation.total_items} item disetujui ·{" "}
                {latestConfirmation.filled_count}/{latestConfirmation.total_items} terisi
                <br />
                {formatDate(latestConfirmation.confirmed_at)} oleh{" "}
                {latestConfirmation.confirmer_name ?? "Supervisor Departemen"}
                {latestConfirmation.confirmer_role
                  ? ` · ${ROLE_LABELS[latestConfirmation.confirmer_role] ?? latestConfirmation.confirmer_role}`
                  : ""}
              </p>
              {latestConfirmation.note ? (
                <p
                  className={cn(
                    "mt-2 rounded-lg border px-2.5 py-2 text-[11px] leading-relaxed",
                    latestConfirmation.is_partial === 1
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : "border-line bg-surface/70 text-muted",
                  )}
                >
                  <span className="font-semibold">Alasan / catatan:</span> {latestConfirmation.note}
                </p>
              ) : null}
            </>
          ) : (
            <>
              <StatusPill tone="neutral">Belum ada permintaan</StatusPill>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                Supervisor Departemen belum mengajukan permintaan kelulusan melalui ruang tinjauan.
              </p>
            </>
          )}
          {overview.trainee.trainingStartDate || overview.trainee.trainingEndDate ? (
            <p className="mt-2 text-[10px] leading-relaxed text-muted">
              Masa training: {overview.trainee.trainingStartDate ? formatDate(overview.trainee.trainingStartDate) : "—"}{" "}
              s.d. {overview.trainee.trainingEndDate ? formatDate(overview.trainee.trainingEndDate) : "—"}
              {trainingPeriodEnded ? " · telah berakhir" : overview.trainee.trainingEndDate ? " · masih berjalan" : ""}
            </p>
          ) : null}
        </div>
        <div className="p-4 sm:p-5">
          <p className="section-label mb-2">Penguasaan AI</p>
          {aiView ? (
            <>
              <p className="flex items-baseline gap-1.5">
                <Sparkles className="h-4 w-4 text-ihg" strokeWidth={1.9} />
                <span className="text-2xl font-bold tracking-tight text-navy">{aiView.mastery_percent}</span>
                <span className="text-[11px] font-semibold text-muted">%</span>
              </p>
              <p className="mt-1 text-[11px] font-semibold text-ink">Item disetujui Supervisor</p>
              <p className="mt-1 text-[10px] text-muted">
                {aiView.is_overridden ? "Di-override HRD" : `Model ${aiView.model}`} ·{" "}
                {formatDate(aiView.updated_at)}
              </p>
            </>
          ) : (
            <p className="text-xs text-muted">Belum ada ringkasan penguasaan AI.</p>
          )}
        </div>
        <div className="p-4 sm:p-5">
          <p className="section-label mb-2">Penyelesaian Akhir</p>
          {finalDecision?.gm_approved_at ? (
            <StatusPill tone="success">Selesai — Ditandatangani GM</StatusPill>
          ) : finalDecision?.hrd_approved_at ? (
            <StatusPill tone="warning">Menunggu Tanda Tangan GM</StatusPill>
          ) : (
            <StatusPill tone="neutral">Belum ada permintaan</StatusPill>
          )}
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            {finalDecision?.gm_approved_at
              ? `Ditandatangani ${formatDate(finalDecision.gm_approved_at)} oleh ${finalDecision.gm_name ?? "General Manager"}`
              : finalDecision?.hrd_approved_at
                ? `Permintaan disetujui HRD ${formatDate(finalDecision.hrd_approved_at)} · menunggu tanda tangan GM`
                : "Belum ada tanda tangan akhir."}
            {certificate ? ` · Sertifikat ${certificate.certificate_number}` : ""}
          </p>
          {finalDecision?.hrd_note ? (
            <p className="mt-2 rounded-lg border border-forest/15 bg-forest-soft/40 px-2.5 py-2 text-[11px] leading-relaxed text-[#334155]">
              <span className="font-semibold text-forest">Catatan HRD:</span> “{finalDecision.hrd_note}”
            </p>
          ) : null}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-5">
          <ChecklistRecap items={overview.items} />
          <AuditTrail logs={logs} limit={30} />
        </div>

        <div className="min-w-0 space-y-5 xl:sticky xl:top-20 xl:self-start">
          <AiSummaryPanel
            traineeId={traineeId}
            summary={aiView}
            aiStale={overview.aiStale}
            canEdit={canEdit}
            canGenerate={latestConfirmation !== null}
          />
          <FinalDecisionPanel
            traineeId={traineeId}
            viewerRole="hrd"
            confirmation={latestConfirmation}
            trainingStartDate={overview.trainee.trainingStartDate}
            trainingEndDate={overview.trainee.trainingEndDate}
            hrdApprovedAt={finalDecision?.hrd_approved_at ?? null}
            hrdApprovedByName={finalDecision?.hrd_name ?? null}
            hrdNote={finalDecision?.hrd_note ?? ""}
            finalized={overview.finalized}
            gmApprovedAt={finalDecision?.gm_approved_at ?? null}
            gmApprovedByName={finalDecision?.gm_name ?? null}
            certificate={
              certificate
                ? {
                    id: certificate.id,
                    certificate_number: certificate.certificate_number,
                    issued_at: certificate.issued_at,
                  }
                : null
            }
          />
        </div>
      </div>
    </div>
  );
}
