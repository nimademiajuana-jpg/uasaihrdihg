import { ArrowLeft, BookOpenCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChecklistView } from "@/components/checklist-view";
import { PageHeader } from "@/components/ui";
import { requireOpsPage } from "@/lib/auth";
import { DEPARTMENT_LABELS, DEPARTMENT_SLUGS, SLUG_BY_DEPARTMENT } from "@/lib/constants";
import { percent } from "@/lib/format";
import { getTraineeOverview } from "@/lib/queries";
import { PARTICIPANT_ROLES } from "@/lib/types";

export const metadata: Metadata = { title: "Checklist Departemen" };

export default async function DepartmentChecklistPage({
  params,
}: {
  params: Promise<{ dept: string }>;
}) {
  const user = await requireOpsPage(PARTICIPANT_ROLES);
  const { dept: slug } = await params;
  const department = DEPARTMENT_SLUGS[slug.toLowerCase()];
  if (!department) notFound();

  if (!user.department) notFound();
  if (department !== user.department) {
    const ownSlug = SLUG_BY_DEPARTMENT[user.department];
    if (!ownSlug) notFound();
    redirect(`/checklist/${ownSlug}`);
  }

  const overview = await getTraineeOverview(user.id);
  if (!overview) notFound();

  const items = overview.items.filter((item) => item.scope === "department");
  const onboardingFilled = overview.counts.onboarding.filled;
  const onboardingTotal = overview.counts.onboarding.total;

  return (
    <div>
      <PageHeader
        eyebrow="Checklist Trainee"
        title={`Checklist ${DEPARTMENT_LABELS[user.department] ?? user.department}`}
        description={`Modul kompetensi inti departemen ${department}. Centang setiap modul yang sudah dikuasai, tuliskan bukti penerapannya, dan pantau catatan Supervisor Departemen.`}
        actions={
          <Link href="/onboarding" className="btn-secondary">
            <BookOpenCheck className="h-4 w-4" strokeWidth={1.8} />
            Onboarding Umum
            <span className="rounded-full bg-ihg-soft px-2 py-0.5 text-[11px] font-bold text-ihg">
              {onboardingFilled}/{onboardingTotal}
            </span>
          </Link>
        }
      />

      <div className="mb-5">
        <Link
          href="/onboarding"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition-colors hover:text-ihg"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.9} />
          Kembali ke Onboarding Umum ({percent(onboardingFilled, onboardingTotal)}% terisi)
        </Link>
      </div>

      <ChecklistView
        items={items}
        finalized={overview.finalized}
        scopeLabel={`Departemen ${department}`}
      />
    </div>
  );
}
