import { ArrowLeft, ClipboardList } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AuditTrail } from "@/components/audit-trail";
import { ChecklistRecap } from "@/components/checklist-recap";
import { EvidenceReferences } from "@/components/evidence-references";
import { FinalDecisionPanel } from "@/components/final-decision-panel";
import { MiniProgress, PageHeader, StatusPill } from "@/components/ui";
import { requireOpsPage } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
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

  const logs = await getTraineeAuditLogs(traineeId, 80);
  const { counts, latestConfirmation, finalDecision, certificate, aiSummary } = overview;
  const evidenceRefs = parseJsonArray<EvidenceRef>(aiSummary?.evidence_refs_json);
  const viewerRole: "hrd" | "gm" = user.role === "gm" ? "gm" : "hrd";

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
      <section className="card mb-5 grid gap-0 divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <div className="p-4 sm:p-5">
          <p className="section-label mb-2">Checklist</p>
          <MiniProgress filled={counts.filled} approved={counts.approved} total={counts.total} />
          <p className="mt-2 text-[11px] text-muted">
            {counts.revision} revisi · {counts.incomplete} belum lengkap · {counts.pending} menunggu tinjauan · {counts.draft}{" "}
            draft
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="section-label mb-2">Konfirmasi HRD</p>
          {latestConfirmation ? (
            <>
              <StatusPill tone={latestConfirmation.is_partial === 1 ? "warning" : "success"}>
                {latestConfirmation.is_partial === 1 ? "Terkonfirmasi parsial" : "Terkonfirmasi lengkap"}
              </StatusPill>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                {latestConfirmation.approved_count}/{latestConfirmation.total_items} approved · {latestConfirmation.filled_count}/
                {latestConfirmation.total_items} terisi
                <br />
                {formatDate(latestConfirmation.confirmed_at)} oleh {latestConfirmation.confirmer_name ?? "HRD"}
              </p>
            </>
          ) : (
            <>
              <StatusPill tone="neutral">Belum dikonfirmasi</StatusPill>
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                Paket belum dikonfirmasi HRD melalui ruang tinjauan.
              </p>
            </>
          )}
        </div>
      </section>

      <div className="space-y-5">
        <FinalDecisionPanel
          traineeId={traineeId}
          viewerRole={viewerRole}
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
        <ChecklistRecap items={overview.items} />
        <AuditTrail logs={logs} limit={30} />
        <EvidenceReferences refs={evidenceRefs} />
      </div>
    </div>
  );
}
