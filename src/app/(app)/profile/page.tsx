import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TraineeProfile } from "@/components/trainee-profile";
import { requireOpsPage } from "@/lib/auth";
import { DEPARTMENT_LABELS, ROLE_LABELS } from "@/lib/constants";
import { getTraineeProfile } from "@/lib/queries";
import { PARTICIPANT_ROLES } from "@/lib/types";

export const metadata: Metadata = { title: "Profil Trainee" };

export default async function ProfilePage() {
  const user = await requireOpsPage(PARTICIPANT_ROLES);
  const profile = await getTraineeProfile(user.id);
  if (!profile) notFound();

  const departmentLabel = DEPARTMENT_LABELS[profile.department] ?? profile.department;
  const roleLabel = `${departmentLabel} ${ROLE_LABELS[user.role] ?? "Trainee"}`;

  return <TraineeProfile profile={profile} roleLabel={roleLabel} departmentLabel={departmentLabel} />;
}
