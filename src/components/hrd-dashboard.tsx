import { HrdWorkspace } from "@/components/hrd-workspace";
import { RecentActivityCard } from "@/components/recent-activity-card";
import { toManagedUsers } from "@/lib/managed-users";
import { getOpsUsersByProperty, getPropertyStats } from "@/lib/queries";
import type { OpsSessionUser } from "@/lib/types";

export async function HrdDashboard({
  user,
  selectedTraineeId = null,
}: {
  user: OpsSessionUser;
  selectedTraineeId?: number | null;
}) {
  const stats = await getPropertyStats(user.propertyId);
  const opsUsers = await getOpsUsersByProperty(user.propertyId);

  // Akun HRD Manager dan General Manager bersifat paten dan tidak ditampilkan di dashboard.
  const managedUsers = toManagedUsers(opsUsers, user.id, stats.trainees).filter(
    (account) => account.role !== "hrd" && account.role !== "gm",
  );

  return (
    <div>
      <HrdWorkspace accounts={managedUsers} initialFocusAccountId={selectedTraineeId}>
        <RecentActivityCard propertyId={user.propertyId} trainees={stats.trainees} />
      </HrdWorkspace>
    </div>
  );
}
