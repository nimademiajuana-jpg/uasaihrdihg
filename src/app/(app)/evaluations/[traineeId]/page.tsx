import { ArrowLeft, ClipboardList, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AiSummaryPanel, type AiSummaryView } from "@/components/ai-summary-panel";
import { AuditTrail } from "@/components/audit-trail";
import { ChecklistRecap } from "@/components/checklist-recap";
import { FinalDecisionPanel } from "@/components/final-decision-panel";
import { DecisionBadge, MiniProgress, PageHeader, StatusPill } from "@/components/ui";
import { requireOpsPage } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { getTraineeAuditLogs, getTraineeOverview } from "@/lib/queries";
import type { EvidenceRef, RecommendedAction } from "@/lib/types";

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

export default async function EvaluationPage({
  params,
}: {
  params: Promise<{ traineeId: string }>;
}) {
  const user = await requireOpsPage(["hrd", "gm", "duty_manager"]);
  const { traineeId: traineeParam } = await params;
  const traineeId = Number(traineeParam);
  if (!Number.isInteger(traineeId) || traineeId <= 0) notFound();

  const overview = await getTraineeOverview(traineeId);
  if (!overview || overview.trainee.propertyId !== user.propertyId) notFound();
  if (user.role === "duty_manager" && overview.trainee.department !== user.department) notFound();

  const logs = await getTraineeAuditLogs(traineeId, 80);
  const { counts, latestConfirmation, finalDecision, certificate, aiSummary } = overview;

  const aiView: AiSummaryView | null = aiSummary
    ? {
        readiness_score: aiSummary.readiness_score,
        strengths: parseJsonArray<string>(aiSummary.strengths_json),
        gaps: parseJsonArray<string>(aiSummary.gaps_json),
        recommended_action: aiSummary.recommended_action as RecommendedAction,
        summary_text: aiSummary.summary_text,
        evidence_refs: parseJsonArray<EvidenceRef>(aiSummary.evidence_refs_json),
        override_notes: aiSummary.override_notes ?? "",
        override_by_name: aiSummary.override_by_name ?? null,
        is_overridden: aiSummary.is_overridden === 1,
        model: aiSummary.model,
        updated_at: aiSummary.updated_at,
      }
    : null;

  const canEdit = user.role === "hrd" || user.role === "gm";
  const role: "duty_manager" | "hrd" | "gm" =
    user.role === "duty_manager" ? "duty_manager" : user.role === "hrd" ? "hrd" : "gm";

  return (
    <div>
      <PageHeader
        eyebrow={`Evaluasi Trainee · ${ROLE_LABELS[user.role]}`}
        title={overview.trainee.fullName}
        description={
          <>
            <span className="font-mono text-xs">{overview.trainee.username}</span> · Departemen{" "}
            {overview.trainee.department} · Cohort {overview.trainee.cohort ?? "—"} · {overview.property.hotel_name}
            {!canEdit ? " · Mode hanya baca untuk Duty Manager." : ""}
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
            {counts.revision} revisi · {counts.incomplete} belum lengkap · {counts.pending} menunggu tinjauan · {counts.draft}{" "}
            draft
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="section-label mb-2">Konfirmasi Duty Manager</p>
          {latestConfirmation ? (
            <>
              <StatusPill tone={latestConfirmation.is_partial === 1 ? "warning" : "success"}>
                {latestConfirmation.is_partial === 1 ? "Terkonfirmasi parsial" : "Terkonfirmasi lengkap"}
              </StatusPill>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                {latestConfirmation.approved_count}/{latestConfirmation.total_items} approved · {latestConfirmation.filled_count}/
                {latestConfirmation.total_items} terisi
                <br />
                {formatDate(latestConfirmation.confirmed_at)} oleh {latestConfirmation.confirmer_name ?? "Duty Manager"}
              </p>
            </>
          ) : (
            <>
              <StatusPill tone="neutral">Belum dikonfirmasi</StatusPill>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                Paket belum dikirim Duty Manager ke HRD &amp; GM.
              </p>
            </>
          )}
        </div>
        <div className="p-4 sm:p-5">
          <p className="section-label mb-2">Readiness AI</p>
          {aiView ? (
            <>
              <p className="flex items-baseline gap-1.5">
                <Sparkles className="h-4 w-4 text-ihg" strokeWidth={1.9} />
                <span className="text-2xl font-bold tracking-tight text-navy">{aiView.readiness_score}</span>
                <span className="text-[11px] font-semibold text-muted">/100</span>
              </p>
              <p className="mt-1 text-[11px] font-semibold text-ink">{aiView.recommended_action}</p>
              <p className="mt-1 text-[10px] text-muted">
                {aiView.is_overridden ? "Di-override HRD/GM" : `Model ${aiView.model}`} · {formatDate(aiView.updated_at)}
              </p>
            </>
          ) : (
            <p className="text-xs text-muted">Belum ada ringkasan AI.</p>
          )}
        </div>
        <div className="p-4 sm:p-5">
          <p className="section-label mb-2">Keputusan Final</p>
          <DecisionBadge decision={finalDecision?.gm_approved_at ? finalDecision.decision : null} />
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            {finalDecision?.gm_approved_at
              ? `Ditetapkan ${formatDate(finalDecision.gm_approved_at)} oleh ${finalDecision.gm_name ?? "General Manager"}`
              : finalDecision?.hrd_approved_at
                ? `Terverifikasi HRD ${formatDate(finalDecision.hrd_approved_at)} · menunggu GM`
                : "Belum ada keputusan final."}
            {certificate ? ` · Sertifikat ${certificate.certificate_number}` : ""}
          </p>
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
            viewerRole={role}
          />
          <FinalDecisionPanel
            traineeId={traineeId}
            viewerRole={role}
            hasConfirmation={latestConfirmation !== null}
            confirmationIsPartial={latestConfirmation ? latestConfirmation.is_partial === 1 : null}
            hrdApprovedAt={finalDecision?.hrd_approved_at ?? null}
            hrdApprovedByName={finalDecision?.hrd_name ?? null}
            finalized={overview.finalized}
            gmApprovedAt={finalDecision?.gm_approved_at ?? null}
            gmApprovedByName={finalDecision?.gm_name ?? null}
            decision={finalDecision?.decision ?? null}
            notes={finalDecision?.notes ?? ""}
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
