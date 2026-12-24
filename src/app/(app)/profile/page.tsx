import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TraineeProfile } from "@/components/trainee-profile";
import { requireOpsPage } from "@/lib/auth";
import { DEPARTMENT_LABELS } from "@/lib/constants";
import { getTraineeProfile } from "@/lib/queries";

export const metadata: Metadata = { title: "Profil Trainee" };

export default async function ProfilePage() {
  const user = await requireOpsPage(["trainee"]);
  const profile = await getTraineeProfile(user.id);
  if (!profile) notFound();

  const departmentLabel = DEPARTMENT_LABELS[profile.department] ?? profile.department;
  const roleLabel = `${departmentLabel} Trainee`;

  return <TraineeProfile profile={profile} roleLabel={roleLabel} departmentLabel={departmentLabel} />;
}
