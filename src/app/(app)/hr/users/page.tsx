import { redirect } from "next/navigation";
import { requireOpsPage } from "@/lib/auth";

export default async function HrUsersPage() {
  await requireOpsPage(["hrd"]);
  redirect("/dashboard#kelola-akun");
}
