import { redirect } from "next/navigation";
import { requireOpsPage } from "@/lib/auth";
import { HRD_ROLES } from "@/lib/types";

export default async function HrUsersPage() {
  await requireOpsPage(HRD_ROLES);
  redirect("/dashboard#kelola-akun");
}
