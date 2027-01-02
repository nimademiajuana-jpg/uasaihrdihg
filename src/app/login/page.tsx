import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm, type DemoAccount } from "@/components/login-form";
import { DEMO_PIN, DEPARTMENT_LABELS } from "@/lib/constants";
import { DEMO_SUPERVISORS } from "@/lib/demo-catalog";

export const metadata: Metadata = { title: "Masuk Portal Operasional" };

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    label: "Alya Putri · Trainee FO (selesai + sertifikat)",
    username: "trainee.a.dps",
    secret: DEMO_PIN,
    hint: "Holiday Inn Resort Bali Nusa Dua · 50 item lengkap, ditandatangani, e-sertifikat terbit",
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
    hint: "Nusa Dua · 50 item, paket parsial terkonfirmasi, penguasaan 70%",
  },
  {
    label: "Dwi Anggraini · Trainee HK (revisi berulang)",
    username: "trainee.d.dps",
    secret: DEMO_PIN,
    hint: "Nusa Dua · 3 item revisi, 4 riwayat revisi, belum ada permintaan kelulusan",
  },
  {
    label: "Komang Aditya · Trainee FO (parsial)",
    username: "trainee.k.dps",
    secret: DEMO_PIN,
    hint: "Nusa Dua · 50 item, paket parsial, penguasaan 86%, menunggu tanda tangan GM",
  },
  {
    label: "Putu Indah · Trainee F&B Service (berjalan)",
    username: "trainee.p.dps",
    secret: DEMO_PIN,
    hint: "Nusa Dua · proses berjalan, 4 onboarding approved",
  },
  ...DEMO_SUPERVISORS.map((supervisor) => {
    const departmentLabel = DEPARTMENT_LABELS[supervisor.department] ?? supervisor.department;
    return {
      label: `${supervisor.fullName} · Supervisor ${departmentLabel}`,
      username: supervisor.username,
      secret: DEMO_PIN,
      hint: `Nusa Dua · tinjau checklist & ajukan permintaan kelulusan departemen ${departmentLabel}`,
    };
  }),
  {
    label: "Made Ayu Wulandari · HRD Manager (paten)",
    username: "hrd.dps",
    secret: DEMO_PIN,
    hint: "Setujui permintaan kelulusan Supervisor, kelola akun/modul/sertifikat",
  },
  {
    label: "I Ketut Mahendra · General Manager",
    username: "gm.dps",
    secret: DEMO_PIN,
    hint: "Tinjau ringkasan akhir & catatan HRD, lalu tandatangani penyelesaian akhir",
  },
];

export default function LoginPage() {
  return (
    <AuthShell>
      <LoginForm demoAccounts={DEMO_ACCOUNTS} />
    </AuthShell>
  );
}
