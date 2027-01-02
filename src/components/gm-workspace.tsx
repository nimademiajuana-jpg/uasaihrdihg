import { ArrowRight, FileCheck2, PenLine, Sparkles, UserCheck } from "lucide-react";
import Link from "next/link";
import { EmptyState, InitialsAvatar, PageHeader, StatusPill } from "@/components/ui";
import { DEPARTMENT_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import type { TraineeSummary } from "@/lib/types";

const CARD_CLASS =
  "rounded-2xl border border-[#e4e0d8] bg-white shadow-[0_1px_3px_rgba(30,41,59,0.04)]";

function TraineeCard({ trainee }: { trainee: TraineeSummary }) {
  const signed = Boolean(trainee.gmApprovedAt);
  const department = DEPARTMENT_LABELS[trainee.department] ?? trainee.department;

  return (
    <article id={`gm-trainee-${trainee.id}`} className={`${CARD_CLASS} overflow-hidden`}>
      <div className="flex flex-col gap-4 border-b border-[#ece8e0] px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <InitialsAvatar name={trainee.fullName} photoUrl={trainee.photoUrl} size="lg" />
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold tracking-[-0.01em] text-slateink">
              {trainee.fullName}
            </h2>
            <p className="mt-0.5 text-[11px] text-[#7b7f85]">
              <span className="font-mono font-semibold">{trainee.username}</span>
              {" · "}
              {department}
              {trainee.cohort ? ` · Cohort ${trainee.cohort}` : ""}
            </p>
          </div>
        </div>
        <StatusPill tone={signed ? "success" : "warning"}>
          {signed ? "Selesai — Ditandatangani" : "Menunggu Tanda Tangan"}
        </StatusPill>
      </div>

      <div className="grid gap-4 px-5 py-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-ihg" strokeWidth={1.9} />
            <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#7b7f85]">
              Ringkasan Akhir
            </h3>
          </div>

          {trainee.aiSummary || trainee.aiScore !== null ? (
            <>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-slateink">
                  {trainee.aiScore ?? "—"}
                </span>
                <span className="text-[11px] font-semibold text-[#7b7f85]">% penguasaan</span>
                <span className="ml-auto text-[10px] text-[#7b7f85]">
                  {trainee.approved}/{trainee.total} item disetujui
                </span>
              </div>
              <p className="mt-2 line-clamp-4 text-xs leading-relaxed text-[#4b5563]">
                {trainee.aiSummary || "Ringkasan naratif belum tersedia."}
              </p>
              <p className="mt-2 text-[10px] text-[#7b7f85]">
                {trainee.aiUpdatedAt ? `Diperbarui ${formatDateTime(trainee.aiUpdatedAt)}` : "Ringkasan akhir belum diperbarui"}
                {" · "}Buka kartu untuk melihat kekuatan, gap, dan rincian lengkap.
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-[#7b7f85]">
              Ringkasan akhir belum tersedia.
            </p>
          )}
        </div>

        <div className="min-w-0 rounded-xl border border-forest/15 bg-forest-soft/35 p-3.5">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-forest" strokeWidth={1.9} />
            <h3 className="text-xs font-semibold text-forest">Catatan HRD</h3>
          </div>
          {trainee.hrdNote ? (
            <p className="mt-2 line-clamp-5 text-xs leading-relaxed text-slateink">“{trainee.hrdNote}”</p>
          ) : (
            <p className="mt-2 text-[11px] italic leading-relaxed text-[#7b7f85]">
              HRD tidak menambahkan catatan.
            </p>
          )}
          {trainee.hrdApprovedByName ? (
            <p className="mt-2 text-[10px] leading-relaxed text-[#7b7f85]">
              {trainee.hrdApprovedByName}
              {trainee.hrdVerifiedAt ? ` · ${formatDateTime(trainee.hrdVerifiedAt)}` : ""}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-[#ece8e0] bg-[#faf8f4] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5 text-[11px] text-[#7b7f85]">
          {signed ? (
            <>
              <UserCheck className="h-3.5 w-3.5 text-ihg" strokeWidth={1.9} />
              Ditandatangani {trainee.gmApprovedAt ? formatDateTime(trainee.gmApprovedAt) : "—"} oleh{" "}
              {trainee.gmApprovedByName ?? "General Manager"}
            </>
          ) : (
            <>
              <PenLine className="h-3.5 w-3.5 text-amber-700" strokeWidth={1.9} />
              Siap untuk ditandatangani General Manager.
            </>
          )}
        </p>
        <Link href={`/evaluations/${trainee.id}`} className="btn-primary btn-sm shrink-0">
          {signed ? "Lihat Ringkasan Akhir" : "Lihat & Tanda Tangani"}
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.9} />
        </Link>
      </div>
    </article>
  );
}

export function GmWorkspace({ trainees }: { trainees: TraineeSummary[] }) {
  return (
    <div>
      <PageHeader
        eyebrow="Portal General Manager"
        title="Penyelesaian Akhir Trainee"
        description="Tinjau ringkasan akhir trainee dan catatan HRD, lalu tanda tangani penyelesaian akhir program."
      />

      {trainees.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 className="h-5 w-5 text-ihg" strokeWidth={1.7} />}
          title="Belum ada trainee yang siap ditandatangani"
          description="Trainee akan tampil di sini setelah HRD menyetujui permintaan kelulusan Supervisor Departemen."
        />
      ) : (
        <div className="space-y-4">
          {trainees.map((trainee) => (
            <TraineeCard key={trainee.id} trainee={trainee} />
          ))}
        </div>
      )}
    </div>
  );
}
