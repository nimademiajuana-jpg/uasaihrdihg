import type { Metadata } from "next";
import { VerificationWorkspace, type VerificationItem } from "@/components/verification-workspace";
import { requireOpsPage } from "@/lib/auth";
import { toManagedUsers } from "@/lib/managed-users";
import {
  getIssuedCertificates,
  getOpsUsersByProperty,
  getPropertyStats,
  getTraineeOverview,
} from "@/lib/queries";
import { HRD_ROLES, type CertificateRecord } from "@/lib/types";

export const metadata: Metadata = { title: "Verifikasi & Persetujuan" };

export default async function HrdVerificationPage() {
  const user = await requireOpsPage(HRD_ROLES);
  const [stats, opsUsers, certificates] = await Promise.all([
    getPropertyStats(user.propertyId),
    getOpsUsersByProperty(user.propertyId),
    getIssuedCertificates(user.propertyId),
  ]);

  const managedUsers = toManagedUsers(opsUsers, user.id, stats.trainees);
  const latestCertificateByTrainee = new Map<number, CertificateRecord>();
  for (const certificate of certificates) {
    if (!latestCertificateByTrainee.has(certificate.trainee_id)) {
      latestCertificateByTrainee.set(certificate.trainee_id, certificate);
    }
  }

  const candidates = managedUsers.flatMap((account) => {
    if (!account.isTrainee) return [];
    const needsVerification =
      account.confirmationAt !== null &&
      account.hrdVerifiedAt === null &&
      account.gmApprovedAt === null;
    const certificate = latestCertificateByTrainee.get(account.id) ?? null;
    const needsUpload = certificate !== null && certificate.is_published !== 1;
    if (!needsVerification && !needsUpload) return [];
    return [{ account, needsVerification, needsUpload }];
  });

  const overviews = await Promise.all(
    candidates.map((candidate) => getTraineeOverview(candidate.account.id)),
  );
  const items: VerificationItem[] = [];
  candidates.forEach((candidate, index) => {
    const overview = overviews[index];
    if (!overview) return;
    items.push({ ...candidate, overview });
  });
  items.sort(
    (a, b) =>
      Number(b.needsVerification) - Number(a.needsVerification) ||
      a.account.fullName.localeCompare(b.account.fullName, "id"),
  );

  return <VerificationWorkspace items={items} />;
}
