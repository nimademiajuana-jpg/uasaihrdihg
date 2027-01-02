import { Award, BookOpenCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChecklistView } from "@/components/checklist-view";
import { PageHeader } from "@/components/ui";
import { requireOpsPage } from "@/lib/auth";
import { DEPARTMENT_LABELS, DEPARTMENT_SLUGS, SLUG_BY_DEPARTMENT } from "@/lib/constants";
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
  const publishedCertificate =
    overview.certificate && overview.certificate.is_published === 1
      ? overview.certificate
      : null;

  return (
    <div>
      <PageHeader
        eyebrow="Halaman Utama Trainee"
        title={`Checklist ${DEPARTMENT_LABELS[user.department] ?? user.department}`}
        description={`Modul kompetensi inti departemen ${department}. Centang setiap modul yang sudah dikuasai, tuliskan bukti penerapannya, dan pantau catatan Supervisor Departemen.`}
        actions={
          <>
            {publishedCertificate ? (
              <Link href={`/certificates/${publishedCertificate.id}`} className="btn-primary">
                <Award className="h-4 w-4" strokeWidth={1.8} />
                Unduh Sertifikat
              </Link>
            ) : overview.certificate ? (
              <span
                aria-disabled="true"
                title="E-sertifikat sedang menunggu diunggah HRD ke halaman trainee."
                className="inline-flex shrink-0 cursor-not-allowed items-center gap-2 rounded-full px-2 py-1.5 text-sm font-semibold text-[#a3a6aa]"
              >
                <Award className="h-4 w-4" strokeWidth={1.8} />
                Unduh Sertifikat
              </span>
            ) : null}
            <Link href="/onboarding" className="btn-secondary">
              <BookOpenCheck className="h-4 w-4" strokeWidth={1.8} />
              Onboarding Umum
              <span className="rounded-full bg-ihg-soft px-2 py-0.5 text-[11px] font-bold text-ihg">
                {onboardingFilled}/{onboardingTotal}
              </span>
            </Link>
          </>
        }
      />

      <ChecklistView
        items={items}
        finalized={overview.finalized}
        scopeLabel={`Departemen ${department}`}
      />
    </div>
  );
}
