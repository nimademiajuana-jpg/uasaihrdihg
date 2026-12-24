"use client";

import { Loader2, SquarePen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { TraineeProfile as TraineeProfileData } from "@/lib/types";

const DATE_LONG = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function formatLongDate(value: string | null): string {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const date = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return DATE_LONG.format(date);
}

function AvatarMark() {
  return (
    <svg viewBox="0 0 128 128" className="h-full w-full" role="img" aria-label="Avatar trainee">
      <defs>
        <clipPath id="trainee-avatar-clip">
          <circle cx="64" cy="64" r="54" />
        </clipPath>
      </defs>
      <circle cx="64" cy="64" r="59.5" fill="#eeebe6" stroke="#b8400a" strokeWidth="5.5" />
      <g clipPath="url(#trainee-avatar-clip)" fill="#b8400a">
        <circle cx="64" cy="48" r="19.5" />
        <path d="M22 122 C22 90 41 76 64 76 C87 76 106 90 106 122 Z" />
      </g>
    </svg>
  );
}

const fieldInputClass =
  "h-11 w-full rounded-xl border border-[#e0dcd3] bg-[#fbfaf7] px-3.5 text-sm text-slateink transition-colors placeholder:text-[#a3a6aa] focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15 disabled:cursor-not-allowed disabled:opacity-60";

const fieldLabelClass = "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a8d95]";

export function TraineeProfile({
  profile,
  roleLabel,
  departmentLabel,
}: {
  profile: TraineeProfileData;
  roleLabel: string;
  departmentLabel: string;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [gender, setGender] = useState(profile.gender ?? "");
  const [address, setAddress] = useState(profile.address ?? "");
  const [birthDate, setBirthDate] = useState(profile.birthDate ?? "");
  const [trainingStartDate, setTrainingStartDate] = useState(profile.trainingStartDate ?? "");
  const [trainingEndDate, setTrainingEndDate] = useState(profile.trainingEndDate ?? "");

  function startEdit() {
    setGender(profile.gender ?? "");
    setAddress(profile.address ?? "");
    setBirthDate(profile.birthDate ?? "");
    setTrainingStartDate(profile.trainingStartDate ?? "");
    setTrainingEndDate(profile.trainingEndDate ?? "");
    setError(null);
    setEditing(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gender, address, birthDate, trainingStartDate, trainingEndDate }),
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error ?? "Gagal menyimpan profil. Silakan coba lagi.");
        return;
      }
      setEditing(false);
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  const rows = [
    { label: "Gender", value: profile.gender ?? "—" },
    { label: "Address", value: profile.address ?? "—" },
    { label: "Date of Birth", value: formatLongDate(profile.birthDate) },
    { label: "Training Start Date", value: formatLongDate(profile.trainingStartDate) },
    { label: "Training End Date", value: formatLongDate(profile.trainingEndDate) },
  ];

  return (
    <div>
      <div className="min-w-0">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.01em] text-slateink sm:text-[32px]">
          My Learning Journey
        </h1>
        <p className="mt-1.5 text-[13px] text-[#7b7f85]">Training - Department: {departmentLabel}</p>
      </div>

      <section className="mx-auto mt-8 flex max-w-[780px] flex-col items-center sm:mt-10">
        <div className="relative h-[140px] w-[140px] sm:h-[164px] sm:w-[164px]">
          <AvatarMark />
          {expanded && !editing ? (
            <button
              type="button"
              onClick={startEdit}
              aria-label="Edit profil"
              title="Edit profil"
              className="absolute -bottom-0.5 -right-0.5 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-cream text-brand transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <SquarePen className="h-[26px] w-[26px]" strokeWidth={2} />
            </button>
          ) : null}
        </div>

        <h2 className="mt-4 text-center text-[26px] font-semibold leading-tight tracking-tight text-slateink sm:text-[30px]">
          {profile.fullName}
        </h2>
        <p className="mt-1 text-center text-[13px] text-[#7b7f85] sm:text-sm">{roleLabel}</p>

        {!expanded ? (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="mt-9 cursor-pointer rounded-full px-4 py-1.5 text-[15px] font-medium text-[#6b7078] transition-colors hover:text-slateink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30 sm:mt-10 sm:text-base"
          >
            Show Details
          </button>
        ) : (
          <div className="mt-7 w-full sm:mt-9">
            {!editing ? (
              <>
                <dl className="w-full">
                  {rows.map((row) => (
                    <div
                      key={row.label}
                      className="border-b border-dotted border-[#9a9c9e] py-2.5 text-left text-[14px] leading-relaxed text-[#4b5563] sm:text-[15px]"
                    >
                      <dt className="inline">{row.label}: </dt>
                      <dd className="inline font-medium text-[#3f4650] [overflow-wrap:anywhere]">{row.value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setExpanded(false);
                      setEditing(false);
                      setError(null);
                    }}
                    className="cursor-pointer rounded-full px-4 py-1.5 text-[15px] font-medium text-[#6b7078] transition-colors hover:text-slateink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30 sm:text-base"
                  >
                    Show Less
                  </button>
                </div>
              </>
            ) : (
              <form
                onSubmit={handleSave}
                className="rounded-2xl border border-[#e4e0d8] bg-white p-5 text-left shadow-[0_1px_3px_rgba(30,41,59,0.04)] sm:p-6"
                noValidate
              >
                <div className="mb-5 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#828690]">Profil Trainee</p>
                    <h3 className="mt-1 text-base font-semibold text-slateink">Edit Detail Profil</h3>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="profile-gender" className={fieldLabelClass}>
                      Gender
                    </label>
                    <select
                      id="profile-gender"
                      value={gender}
                      onChange={(event) => setGender(event.target.value)}
                      className={fieldInputClass}
                      disabled={saving}
                    >
                      <option value="">— Pilih —</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="profile-birth" className={fieldLabelClass}>
                      Date of Birth
                    </label>
                    <input
                      id="profile-birth"
                      type="date"
                      value={birthDate}
                      onChange={(event) => setBirthDate(event.target.value)}
                      max="2100-12-31"
                      className={fieldInputClass}
                      disabled={saving}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="profile-address" className={fieldLabelClass}>
                      Address
                    </label>
                    <input
                      id="profile-address"
                      type="text"
                      value={address}
                      onChange={(event) => setAddress(event.target.value)}
                      maxLength={255}
                      placeholder="Alamat domisili"
                      className={fieldInputClass}
                      disabled={saving}
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-start" className={fieldLabelClass}>
                      Training Start Date
                    </label>
                    <input
                      id="profile-start"
                      type="date"
                      value={trainingStartDate}
                      onChange={(event) => setTrainingStartDate(event.target.value)}
                      className={fieldInputClass}
                      disabled={saving}
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-end" className={fieldLabelClass}>
                      Training End Date
                    </label>
                    <input
                      id="profile-end"
                      type="date"
                      value={trainingEndDate}
                      onChange={(event) => setTrainingEndDate(event.target.value)}
                      min={trainingStartDate || undefined}
                      className={fieldInputClass}
                      disabled={saving}
                    />
                  </div>
                </div>

                {error ? (
                  <p
                    className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700"
                    role="alert"
                  >
                    {error}
                  </p>
                ) : null}

                <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setError(null);
                    }}
                    className="inline-flex h-9 cursor-pointer items-center justify-center rounded-full border border-[#e0dcd3] bg-white px-4 text-xs font-semibold text-[#5b6264] transition-colors hover:bg-[#f7f5f0] disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={saving}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-full bg-forest px-5 text-xs font-semibold text-white transition-colors hover:bg-[#185837] disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={saving}
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Menyimpan…
                      </>
                    ) : (
                      "Simpan Perubahan"
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
