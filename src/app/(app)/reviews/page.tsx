import { ClipboardList, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ReviewWorkspace } from "@/components/review-workspace";
import {
  DecisionBadge,
  EmptyState,
  InitialsAvatar,
  MiniProgress,
  PageHeader,
  StatusPill,
} from "@/components/ui";
import { requireOpsPage } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/format";
import { getPropertyStats, getTraineeOverview } from "@/lib/queries";
import {
  LEADERSHIP_ROLES,
  SUPERVISOR_ROLES,
  isSupervisorRole,
  type TraineeSummary,
} from "@/lib/types";

export const metadata: Metadata = { title: "Tinjau Trainee" };

function prioritySort(a: TraineeSummary, b: TraineeSummary): number {
  const score = (t: TraineeSummary) => {
    if (t.gmApprovedAt) return 5;
    if (t.confirmationAt && !t.hrdVerifiedAt) return 0;
    if (t.hrdVerifiedAt && !t.gmApprovedAt) return 1;
    if (!t.confirmationAt && (t.pending > 0 || t.revision > 0 || t.incomplete > 0)) return 1;
    if (!t.confirmationAt) return 2;
    return 3;
  };
  return score(a) - score(b) || a.fullName.localeCompare(b.fullName);
}

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ trainee?: string }>;
}) {
  const user = await requireOpsPage([...LEADERSHIP_ROLES, ...SUPERVISOR_ROLES]);
  const { trainee: traineeParam } = await searchParams;
  const canReview = isSupervisorRole(user.role);
  const supervisorDepartment = user.department;

  const allSummaries = (await getPropertyStats(user.propertyId)).trainees;
  const summaries = (
    canReview
      ? allSummaries.filter((entry) => entry.department === supervisorDepartment)
      : allSummaries
  )
    .slice()
    .sort(prioritySort);

  const header = (
    <PageHeader
      eyebrow={ROLE_LABELS[user.role] ?? (canReview ? "Supervisor Departemen" : "General Manager")}
      title={canReview ? "Ruang Tinjauan Departemen" : "Pantau Tinjauan Supervisor"}
      description={
        canReview
          ? `Tinjau setiap item checklist trainee di departemen ${supervisorDepartment ?? "Anda"} pada ${user.property.hotel_name}: setujui, minta revisi, atau tandai belum lengkap. Setelah selesai, ajukan permintaan kelulusan ke HRD. Permintaan parsial tetap dapat diajukan dengan alasan, misalnya karena masa training telah berakhir.`
          : `Lihat hasil tinjauan item per item yang dilakukan Supervisor Departemen untuk trainee di ${user.property.hotel_name}. Mode hanya baca — persetujuan permintaan kelulusan oleh HRD dan keputusan final GM dilakukan melalui halaman evaluasi.`
      }
    />
  );

  if (summaries.length === 0) {
    return (
      <div>
        {header}
        <EmptyState
          icon={<Users className="h-5 w-5" strokeWidth={1.7} />}
          title={
            canReview
              ? "Belum ada trainee aktif di departemen Anda"
              : "Belum ada trainee aktif"
          }
          description={
            canReview
              ? `Belum ada trainee aktif pada departemen ${supervisorDepartment ?? "Anda"} di properti ini.`
              : "Belum ada trainee aktif di properti ini."
          }
        />
      </div>
    );
  }

  const requestedId = Number(traineeParam);
  if (!traineeParam || !Number.isInteger(requestedId)) {
    redirect(`/reviews?trainee=${summaries[0].id}`);
  }
  const selected = summaries.find((entry) => entry.id === requestedId);
  if (!selected) notFound();

  const overview = await getTraineeOverview(selected.id);
  if (!overview) notFound();

  return (
    <div>
      {header}
      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="card h-fit overflow-hidden lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted" strokeWidth={1.8} />
              <h2 className="text-sm font-bold text-navy">Daftar Trainee</h2>
            </div>
            <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-muted ring-1 ring-inset ring-line">
              {summaries.length}
            </span>
          </div>
          <ul className="thin-scroll max-h-[360px] divide-y divide-line/70 overflow-y-auto lg:max-h-[calc(100vh-13rem)]">
            {summaries.map((trainee) => {
              const active = trainee.id === selected.id;
              return (
                <li key={trainee.id}>
                  <Link
                    href={`/reviews?trainee=${trainee.id}`}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "block px-4 py-3.5 transition-colors",
                      active ? "bg-ihg-soft/70" : "hover:bg-surface",
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <InitialsAvatar name={trainee.fullName} photoUrl={trainee.photoUrl} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className={cn("truncate text-sm font-bold", active ? "text-ihg" : "text-navy")}>
                          {trainee.fullName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {trainee.department} · {trainee.cohort ?? "—"}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2.5">
                      <MiniProgress filled={trainee.filled} approved={trainee.approved} total={trainee.total} compact />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {trainee.gmApprovedAt ? (
                        <DecisionBadge decision={trainee.decision} />
                      ) : trainee.confirmationAt ? (
                        trainee.confirmationIsPartial ? (
                          <StatusPill tone="warning">Parsial</StatusPill>
                        ) : (
                          <StatusPill tone="success">Permintaan lengkap</StatusPill>
                        )
                      ) : (
                        <StatusPill tone="neutral">Belum ada permintaan</StatusPill>
                      )}
                      {trainee.pending > 0 ? (
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700 ring-1 ring-inset ring-sky-200">
                          {trainee.pending} baru
                        </span>
                      ) : null}
                      {trainee.revision > 0 ? (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                          {trainee.revision} revisi
                        </span>
                      ) : null}
                      {trainee.unconfirmedCount > 0 && trainee.confirmationAt ? (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                          {trainee.unconfirmedCount} belum dikirim
                        </span>
                      ) : null}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>

        <div className="min-w-0">
          {overview ? (
            <ReviewWorkspace
              key={overview.trainee.id}
              trainee={{
                id: overview.trainee.id,
                fullName: overview.trainee.fullName,
                username: overview.trainee.username,
                department: overview.trainee.department,
                cohort: overview.trainee.cohort,
                photoUrl: overview.trainee.photoUrl,
              }}
              initialItems={overview.items}
              confirmation={overview.latestConfirmation}
              hrdVerifiedAt={overview.finalDecision?.hrd_approved_at ?? null}
              finalized={overview.finalized}
              canReview={canReview}
              roleLabel={ROLE_LABELS[user.role] ?? (canReview ? "Supervisor Departemen" : "General Manager")}
              trainingStartDate={overview.trainee.trainingStartDate}
              trainingEndDate={overview.trainee.trainingEndDate}
            />
          ) : (
            <EmptyState
              icon={<ClipboardList className="h-5 w-5" strokeWidth={1.7} />}
              title="Pilih trainee"
              description="Pilih salah satu trainee pada daftar untuk melihat ruang tinjauan."
            />
          )}
        </div>
      </div>
    </div>
  );
}
