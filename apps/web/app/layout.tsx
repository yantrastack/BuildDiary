import type { Metadata, Viewport } from "next";
import { Anek_Telugu } from "next/font/google";
import { cookies } from "next/headers";
import { getUser } from "@/lib/auth";
import { RegisterSW } from "@/components/pwa";
import "./globals.css";

const anek = Anek_Telugu({ subsets: ["latin", "telugu"], axes: ["wdth"], variable: "--font-anek", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Site Diary", template: "%s · Site Diary" },
  description: "Our house build: daily updates, bills, quotes, permissions and money.",
  manifest: "/manifest.webmanifest",
  robots: { index: false, follow: false },
  icons: { apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Site Diary", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#1F3A93" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, jar] = await Promise.all([getUser(), cookies()]);
  const theme = jar.get("theme")?.value;
  return (
    <html lang={user?.locale === "te" ? "te" : "en"} data-theme={theme === "dark" || theme === "light" ? theme : undefined} className={anek.variable}>
      <body>{children}<RegisterSW /></body>
    </html>
  );
}
