import { ArrowRight, ClipboardCheck, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChecklistView } from "@/components/checklist-view";
import { PageHeader } from "@/components/ui";
import { requireOpsPage } from "@/lib/auth";
import { SLUG_BY_DEPARTMENT } from "@/lib/constants";
import { percent } from "@/lib/format";
import { getTraineeOverview } from "@/lib/queries";
import { PARTICIPANT_ROLES } from "@/lib/types";

export const metadata: Metadata = { title: "Onboarding Umum" };

export default async function OnboardingPage() {
  const user = await requireOpsPage(PARTICIPANT_ROLES);
  const overview = await getTraineeOverview(user.id);
  if (!overview) notFound();

  const items = overview.items.filter((item) => item.scope === "onboarding");
  if (items.length === 0) notFound();

  const deptSlug = user.department ? SLUG_BY_DEPARTMENT[user.department] : null;
  const deptFilled = overview.counts.department.filled;
  const deptTotal = overview.counts.department.total;

  if (overview.counts.onboarding.total === 0 && deptSlug) redirect(`/checklist/${deptSlug}`);

  return (
    <div>
      <PageHeader
        eyebrow="Checklist Trainee"
        title="Onboarding Umum"
        description="Selesaikan seluruh modul pengenalan properti dan budaya IHG. Centang setiap modul yang sudah Anda pahami, tambahkan catatan belajar, lalu pantau status tinjauan Supervisor Departemen."
        actions={
          deptSlug ? (
            <Link href={`/checklist/${deptSlug}`} className="btn-primary">
              <ClipboardCheck className="h-4 w-4" strokeWidth={1.8} />
              Checklist {user.department}
              <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
            </Link>
          ) : null
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <div className="card flex items-center gap-3.5 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ihg-soft text-ihg">
            <ListChecks className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Onboarding Umum</p>
            <p className="mt-0.5 text-sm font-bold text-navy">
              {overview.counts.onboarding.filled}/{overview.counts.onboarding.total} terisi ·{" "}
              {overview.counts.onboarding.approved} approved
            </p>
          </div>
          <span className="ml-auto text-lg font-bold text-ihg">
            {percent(overview.counts.onboarding.filled, overview.counts.onboarding.total)}%
          </span>
        </div>
        {deptSlug ? (
          <Link
            href={`/checklist/${deptSlug}`}
            className="card flex items-center gap-3.5 p-4 transition-colors hover:border-ihg/40"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-navy">
              <ClipboardCheck className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Checklist {user.department}</p>
              <p className="mt-0.5 text-sm font-bold text-navy">
                {deptFilled}/{deptTotal} terisi · {overview.counts.department.approved} approved
              </p>
            </div>
            <span className="ml-auto text-lg font-bold text-navy">{percent(deptFilled, deptTotal)}%</span>
          </Link>
        ) : null}
      </div>

      <ChecklistView items={items} finalized={overview.finalized} scopeLabel="Onboarding Umum" />
    </div>
  );
}
