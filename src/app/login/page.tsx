import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm, type DemoAccount } from "@/components/login-form";
import { DEMO_PIN } from "@/lib/constants";

export const metadata: Metadata = { title: "Masuk Portal Operasional" };

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    label: "Alya Putri · Trainee FO (selesai + sertifikat)",
    username: "trainee.a.dps",
    secret: DEMO_PIN,
    hint: "Holiday Inn Resort Bali Nusa Dua · paket lengkap, final, e-sertifikat terbit",
  },
  {
    label: "Bima Pratama · Trainee FO (perlu ditinjau)",
    username: "trainee.b.dps",
    secret: DEMO_PIN,
    hint: "Nusa Dua · onboarding 5/6 approved, 1 revisi, 1 belum diisi",
  },
  {
    label: "Citra Lestari · Trainee F&B Service (parsial)",
    username: "trainee.c.dps",
    secret: DEMO_PIN,
    hint: "Nusa Dua · paket parsial terkonfirmasi, AI 56 → Perpanjang Probation",
  },
  {
    label: "Dwi Anggraini · Trainee HK (revisi berulang)",
    username: "trainee.d.dps",
    secret: DEMO_PIN,
    hint: "Nusa Dua · 3 item revisi, 4 riwayat revisi, belum dikonfirmasi",
  },
  {
    label: "Komang Aditya · Trainee FO (parsial)",
    username: "trainee.k.dps",
    secret: DEMO_PIN,
    hint: "Nusa Dua · paket parsial, AI 71, menunggu keputusan GM",
  },
  {
    label: "Putu Indah · Trainee F&B Service (berjalan)",
    username: "trainee.p.dps",
    secret: DEMO_PIN,
    hint: "Nusa Dua · proses berjalan, 4 onboarding approved",
  },
  {
    label: "Made Ayu Wulandari · HRD Manager (paten)",
    username: "hrd.dps",
    secret: DEMO_PIN,
    hint: "Tinjau & konfirmasi checklist, verifikasi paket, kelola akun/modul/sertifikat",
  },
  {
    label: "I Ketut Mahendra · General Manager",
    username: "gm.dps",
    secret: DEMO_PIN,
    hint: "Keputusan final, terbitkan e-sertifikat, lihat rekap",
  },
];

export default function LoginPage() {
  return (
    <AuthShell>
      <LoginForm demoAccounts={DEMO_ACCOUNTS} />
    </AuthShell>
  );
}
