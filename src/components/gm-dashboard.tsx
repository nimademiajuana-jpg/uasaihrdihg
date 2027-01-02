import { GmWorkspace } from "@/components/gm-workspace";
import { getPropertyStats } from "@/lib/queries";
import type { OpsSessionUser } from "@/lib/types";

export async function GmDashboard({
  user,
}: {
  user: OpsSessionUser;
  selectedTraineeId?: number | null;
}) {
  const stats = await getPropertyStats(user.propertyId);
  const trainees = stats.trainees
    .filter((trainee) => trainee.hrdVerifiedAt || trainee.gmApprovedAt)
    .sort((a, b) => {
      const aSigned = a.gmApprovedAt ? 1 : 0;
      const bSigned = b.gmApprovedAt ? 1 : 0;
      return aSigned - bSigned || a.fullName.localeCompare(b.fullName, "id");
    });

  return <GmWorkspace trainees={trainees} />;
}
