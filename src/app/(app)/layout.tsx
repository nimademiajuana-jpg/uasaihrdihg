import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ExitGuardProvider } from "@/components/exit-guard";
import { getOpsSession } from "@/lib/auth";

export default async function OpsAppLayout({ children }: { children: React.ReactNode }) {
  const user = await getOpsSession();
  if (!user) redirect("/login");
  if (user.mustChangePin) redirect("/settings");

  return (
    <ExitGuardProvider>
      <AppShell user={user}>{children}</AppShell>
    </ExitGuardProvider>
  );
}
