import { GmWorkspace } from "@/components/gm-workspace";
import { RecentActivityCard } from "@/components/recent-activity-card";
import { toManagedUsers } from "@/lib/managed-users";
import { getAiSummariesByProperty, getOpsUsersByProperty, getPropertyStats } from "@/lib/queries";
import type { OpsSessionUser } from "@/lib/types";

export async function GmDashboard({
  user,
  selectedTraineeId = null,
}: {
  user: OpsSessionUser;
  selectedTraineeId?: number | null;
}) {
  const [stats, opsUsers, aiSummaries] = await Promise.all([
    getPropertyStats(user.propertyId),
    getOpsUsersByProperty(user.propertyId),
    getAiSummariesByProperty(user.propertyId),
  ]);

  const analyticsAccounts = toManagedUsers(
    opsUsers,
    user.id,
    stats.trainees,
    aiSummaries,
  ).filter((account) => account.isTrainee);

  return (
    <div>
      <GmWorkspace
        key={selectedTraineeId ?? "all"}
        trainees={stats.trainees}
        analyticsAccounts={analyticsAccounts}
        initialFocusTraineeId={selectedTraineeId}
      >
        <RecentActivityCard propertyId={user.propertyId} trainees={stats.trainees} />
      </GmWorkspace>
    </div>
  );
}
