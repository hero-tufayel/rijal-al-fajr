import type { Metadata, Viewport } from "next";
import { AppProvider } from "@/lib/store";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rijal Al-Fajr | ফজর উপস্থিতি ও কমিউনিটি PWA",
  description:
    "Mosque Fajr attendance & community platform with 30s anti-screenshot QR, Adhan prayer window, family check-in, and 40-day Roll of Honour.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Rijal Al-Fajr",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#060d13" },
    { media: "(prefers-color-scheme: light)", color: "#059669" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn" className="dark h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 dark:bg-[#060d13] dark:text-slate-100">
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
