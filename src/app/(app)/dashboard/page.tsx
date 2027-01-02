import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GmDashboard } from "@/components/gm-dashboard";
import { HrdDashboard } from "@/components/hrd-dashboard";
import { TraineeDashboard } from "@/components/trainee-dashboard";
import { requireOpsPage } from "@/lib/auth";
import { participantChecklistPath } from "@/lib/navigation";
import { isHrdRole, isParticipantRole, isSupervisorRole } from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tinjau?: string }>;
}) {
  const user = await requireOpsPage();
  if (isParticipantRole(user.role)) {
    const checklistPath = participantChecklistPath(user.department);
    if (checklistPath) redirect(checklistPath);
    return <TraineeDashboard user={user} />;
  }
  if (isSupervisorRole(user.role)) redirect("/reviews");

  const { tinjau } = await searchParams;
  const selectedTraineeId = Number(tinjau);
  const focusTraineeId =
    Number.isInteger(selectedTraineeId) && selectedTraineeId > 0 ? selectedTraineeId : null;

  if (isHrdRole(user.role)) {
    return <HrdDashboard user={user} selectedTraineeId={focusTraineeId} />;
  }

  return <GmDashboard user={user} selectedTraineeId={focusTraineeId} />;
}
