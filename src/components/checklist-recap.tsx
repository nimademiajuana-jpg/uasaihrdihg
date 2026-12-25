import { Check, FileText, MessageSquareText, Minus } from "lucide-react";
import { ApprovalBadge } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import type { TraineeModuleItem } from "@/lib/types";

function RecapItem({ item, index }: { item: TraineeModuleItem; index: number }) {
  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex items-start gap-3">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-surface text-[11px] font-bold text-navy ring-1 ring-inset ring-line">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-snug text-navy">{item.title}</p>
              {item.description ? <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{item.description}</p> : null}
            </div>
            <ApprovalBadge status={item.approvalStatus} />
          </div>

          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-line bg-surface/60 px-3 py-2">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                <FileText className="h-3 w-3" strokeWidth={1.9} />
                Isian Trainee
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-ink">
                {item.isChecked ? (
                  <>
                    <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#8a8d95] text-white">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                    Sudah dicentang
                  </>
                ) : (
                  <>
                    <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-slate-300 text-white">
                      <Minus className="h-2.5 w-2.5" strokeWidth={3} />
                    </span>
                    Belum dicentang
                  </>
                )}
              </p>
              <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-muted">
                {item.notes.trim() ? item.notes : "Tidak ada catatan dari trainee."}
              </p>
            </div>
            <div className="rounded-lg border border-line bg-surface/60 px-3 py-2">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                <MessageSquareText className="h-3 w-3" strokeWidth={1.9} />
                Catatan Duty Manager
              </p>
              <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-ink">
                {item.approvalNote.trim()
                  ? item.approvalNote
                  : item.approvalStatus === "submitted"
                    ? "Menunggu tinjauan Duty Manager."
                    : item.approvalStatus === "draft"
                      ? "Belum diisi oleh trainee."
                      : "Tidak ada catatan tambahan."}
              </p>
              {item.approvedAt ? (
                <p className="mt-1 text-[10px] text-muted">
                  {item.approvedByName ?? "Duty Manager"} · {formatDateTime(item.approvedAt)}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

export function ChecklistRecap({ items }: { items: TraineeModuleItem[] }) {
  const onboarding = items.filter((item) => item.scope === "onboarding");
  const department = items.filter((item) => item.scope === "department");

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-base font-bold text-navy">Rekap Checklist Trainee</h2>
          <p className="mt-0.5 text-xs text-muted">
            Isian trainee dan hasil tinjauan Duty Manager per item — {items.filter((i) => i.isChecked).length}/{items.length}{" "}
            item terisi, {items.filter((i) => i.approvalStatus === "approved").length} approved.
          </p>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between bg-surface/70 px-5 py-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-navy">Onboarding Umum</p>
          <span className="text-[11px] text-muted">
            {onboarding.filter((i) => i.approvalStatus === "approved").length}/{onboarding.length} approved
          </span>
        </div>
        {onboarding.length > 0 ? (
          <ul className="divide-y divide-line/70">
            {onboarding.map((item, index) => (
              <RecapItem key={item.moduleId} item={item} index={index} />
            ))}
          </ul>
        ) : (
          <p className="px-5 py-4 text-xs text-muted">Tidak ada modul onboarding aktif.</p>
        )}

        <div className="flex items-center justify-between border-t border-line bg-surface/70 px-5 py-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-navy">
            Checklist Departemen {department[0]?.department ?? ""}
          </p>
          <span className="text-[11px] text-muted">
            {department.filter((i) => i.approvalStatus === "approved").length}/{department.length} approved
          </span>
        </div>
        {department.length > 0 ? (
          <ul className="divide-y divide-line/70">
            {department.map((item, index) => (
              <RecapItem key={item.moduleId} item={item} index={index} />
            ))}
          </ul>
        ) : (
          <p className="px-5 py-4 text-xs text-muted">Tidak ada modul departemen aktif.</p>
        )}
      </div>
    </section>
  );
}
