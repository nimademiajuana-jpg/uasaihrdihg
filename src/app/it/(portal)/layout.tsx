import { ItShell } from "@/components/it-shell";
import { requireItPage } from "@/lib/auth";

export default async function ItPortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requireItPage();
  return <ItShell user={user}>{children}</ItShell>;
}
