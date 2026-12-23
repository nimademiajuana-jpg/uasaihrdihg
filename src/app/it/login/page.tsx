import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm, type DemoAccount } from "@/components/login-form";
import { DEMO_IT_EMAIL, DEMO_IT_PASSWORD } from "@/lib/constants";

export const metadata: Metadata = { title: "Masuk Portal IT" };

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    label: "IHG IT Service Desk",
    username: DEMO_IT_EMAIL,
    secret: DEMO_IT_PASSWORD,
    hint: "Akses terbatas pada /it/* — tidak dapat membuka halaman Learning Journey",
  },
];

export default function ItLoginPage() {
  return (
    <AuthShell variant="it">
      <LoginForm mode="it" demoAccounts={DEMO_ACCOUNTS} />
    </AuthShell>
  );
}
