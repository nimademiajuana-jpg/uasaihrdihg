import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm, type DemoAccount } from "@/components/login-form";
import { DEMO_PIN } from "@/lib/constants";

export const metadata: Metadata = { title: "Masuk Portal Operasional" };

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    label: "Alya Putri · Trainee FO (selesai + sertifikat)",
    username: "trainee.a.jkt",
    secret: DEMO_PIN,
    hint: "Holiday Inn Express Jakarta · paket lengkap, final, e-sertifikat terbit",
  },
  {
    label: "Bima Pratama · Trainee FO (perlu ditinjau)",
    username: "trainee.b.jkt",
    secret: DEMO_PIN,
    hint: "Jakarta · onboarding 5/6 approved, 1 revisi, 1 belum diisi",
  },
  {
    label: "Citra Lestari · Trainee F&B Service (parsial)",
    username: "trainee.c.jkt",
    secret: DEMO_PIN,
    hint: "Jakarta · paket parsial terkonfirmasi, AI 56 → Perpanjang Probation",
  },
  {
    label: "Dwi Anggraini · Trainee HK (revisi berulang)",
    username: "trainee.d.jkt",
    secret: DEMO_PIN,
    hint: "Jakarta · 3 item revisi, 4 riwayat revisi, belum dikonfirmasi",
  },
  {
    label: "Siti Rahmawati · Duty Manager FO Jakarta",
    username: "dm.fo.jkt",
    secret: DEMO_PIN,
    hint: "Review item Bima & Alya, konfirmasi paket ke HRD/GM",
  },
  {
    label: "Budi Santoso · Duty Manager F&B Service Jakarta",
    username: "dm.fbs.jkt",
    secret: DEMO_PIN,
    hint: "Review item Citra, konfirmasi parsial",
  },
  {
    label: "Maya Sari · Duty Manager Housekeeping Jakarta",
    username: "dm.hk.jkt",
    secret: DEMO_PIN,
    hint: "Review item Dwi dan konfirmasi parsial",
  },
  {
    label: "Rina Kartika · HRD Manager Jakarta (paten)",
    username: "hrd.jkt",
    secret: DEMO_PIN,
    hint: "Verifikasi paket, override AI, kelola akun/modul/template sertifikat",
  },
  {
    label: "Andreas Wijaya · General Manager Jakarta",
    username: "gm.jkt",
    secret: DEMO_PIN,
    hint: "Keputusan final, terbitkan e-sertifikat, lihat rekap",
  },
  {
    label: "Made Ayu Wulandari · HRD Manager Bali (paten)",
    username: "hrd.dps",
    secret: DEMO_PIN,
    hint: "Properti Bali · uji isolasi data antar-hotel",
  },
  {
    label: "I Ketut Mahendra · General Manager Bali",
    username: "gm.dps",
    secret: DEMO_PIN,
    hint: "Bali · Komang sudah diverifikasi HRD, menunggu keputusan GM",
  },
  {
    label: "Komang Aditya · Trainee FO Bali (parsial)",
    username: "trainee.k.dps",
    secret: DEMO_PIN,
    hint: "Holiday Inn Resort Bali Sanur · paket parsial, AI 71",
  },
];

export default function LoginPage() {
  return (
    <AuthShell variant="ops">
      <LoginForm mode="ops" demoAccounts={DEMO_ACCOUNTS} />
    </AuthShell>
  );
}
