"use client";

import { Camera, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent } from "react";
import { cn } from "@/lib/format";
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

async function fileToSquareDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Gagal membaca gambar."));
      img.src = objectUrl;
    });
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Browser tidak mendukung pengolahan gambar.");
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const sx = (image.naturalWidth - side) / 2;
    const sy = (image.naturalHeight - side) / 2;
    ctx.drawImage(image, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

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
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [photo, setPhoto] = useState<string | null>(profile.photoUrl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Pilih file gambar (JPG, PNG, atau WEBP).");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const dataUrl = await fileToSquareDataUrl(file);
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photo: dataUrl }),
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; photoUrl?: string | null };
      if (!response.ok || !data.ok) {
        setError(data.error ?? "Gagal menyimpan foto profil. Silakan coba lagi.");
        return;
      }
      setPhoto(data.photoUrl ?? dataUrl);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tidak dapat memproses foto. Coba gambar lain.");
    } finally {
      setSaving(false);
    }
  }

  const rows: Array<{ label: string; value: string; highlight?: boolean }> = [
    ...(profile.hasCertificate
      ? [
          {
            label: "Status",
            value: "Telah menyelesaikan Learning Journey",
            highlight: true,
          },
        ]
      : []),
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
          {photo ? (
            <div className="h-full w-full overflow-hidden rounded-full border-[5.5px] border-brand bg-cream">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt={`Foto profil ${profile.fullName}`} className="h-full w-full object-cover" />
            </div>
          ) : (
            <AvatarMark />
          )}

          <input
            ref={fileInputRef}
            id="profile-photo-input"
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={handlePhotoChange}
            disabled={saving}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Ganti foto profil"
            title="Ganti foto profil"
            disabled={saving}
            className="absolute -bottom-0.5 -right-0.5 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-cream text-brand transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {saving ? (
              <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2} />
            ) : (
              <Camera className="h-[22px] w-[22px]" strokeWidth={2} />
            )}
          </button>
        </div>

        {error ? (
          <p
            className="mt-3 max-w-[320px] rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-center text-xs leading-relaxed text-red-700"
            role="alert"
          >
            {error}
          </p>
        ) : null}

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
            <dl className="w-full">
              {rows.map((row) => (
                <div
                  key={row.label}
                  className="border-b border-dotted border-[#9a9c9e] py-2.5 text-left text-[14px] leading-relaxed text-[#4b5563] sm:text-[15px]"
                >
                  <dt className="inline">{row.label}: </dt>
                  <dd
                    className={cn(
                      "inline font-medium [overflow-wrap:anywhere]",
                      row.highlight ? "font-semibold text-forest" : "text-[#3f4650]",
                    )}
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="cursor-pointer rounded-full px-4 py-1.5 text-[15px] font-medium text-[#6b7078] transition-colors hover:text-slateink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30 sm:text-base"
              >
                Show Less
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
