import type { Metadata, Viewport } from "next";
import { Playfair_Display, Plus_Jakarta_Sans, Poppins } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const poppins = Poppins({
  variable: "--font-poppins-google",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "IHG Learning Journey Tracker",
    template: "%s · IHG Learning Journey Tracker",
  },
  description:
    "Platform digital Learning Journey multi-property IHG Hotels & Resorts: checklist onboarding dan departemen, autosave, review berjenjang, AI Auto-Summary, dan e-sertifikat dinamis.",
};

export const viewport: Viewport = {
  themeColor: "#00704A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${jakarta.variable} ${playfair.variable} ${poppins.variable}`}>
      <body className="min-h-screen bg-surface text-ink">{children}</body>
    </html>
  );
}
