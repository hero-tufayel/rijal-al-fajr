"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Home,
  Languages,
  Monitor,
  Moon,
  QrCode,
  Settings,
  Sun,
  Trophy,
  Wifi,
  WifiOff,
} from "lucide-react";
import { getT } from "@/lib/i18n";
import { getGateScreenHref } from "@/lib/seedData";
import { useApp } from "@/lib/store";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isGateScreen = pathname?.includes("/screen");

  const {
    mode,
    lang,
    setLang,
    theme,
    toggleTheme,
    isOnline,
    pendingSyncCount,
    testWindowOverride,
    setTestWindowOverride,
    mosques,
    activeMosque,
    setActiveMosqueId,
    currentUser,
  } = useApp();

  const t = getT(lang);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [swReady, setSwReady] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => setSwReady(true))
        .catch(() => setSwReady(false));
    }

    const handleInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handleInstall);
    return () => window.removeEventListener("beforeinstallprompt", handleInstall);
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === "accepted") {
      setInstallPrompt(null);
    }
  };

  if (isGateScreen) {
    return <div className="min-h-screen">{children}</div>;
  }

  const navItems = [
    { href: "/", label: t("navHome"), icon: Home },
    { href: "/scan", label: t("navScan"), icon: QrCode },
    { href: "/leaderboard", label: t("navPodium"), icon: Trophy },
    { href: "/volunteer", label: t("navVolunteer"), icon: ClipboardCheck },
    { href: "/honour", label: t("navHonour"), icon: Award },
  ];

  return (
    <div className="min-h-screen flex flex-col pb-20 md:pb-8">
      {/* Top Sticky Header */}
      <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#08121b]/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white shadow-sm shrink-0">
              <Moon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm sm:text-base tracking-tight truncate">
                {t("appName")}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {lang === "bn" ? activeMosque?.nameBn || activeMosque?.name : activeMosque?.name}
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Offline / Sync indicator */}
            <div
              title={isOnline ? t("online") : t("offline")}
              className={`flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium border ${
                isOnline
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
              }`}
            >
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              <span className="hidden sm:inline">
                {isOnline ? t("online") : t("offline")}
              </span>
              {pendingSyncCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px]">
                  {pendingSyncCount}
                </span>
              )}
            </div>

            {/* Test Window Override Quick Pill */}
            <button
              type="button"
              onClick={() => setTestWindowOverride(!testWindowOverride)}
              title={t("testOverrideDesc")}
              className={`hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                testWindowOverride
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <CheckCircle2 className="w-3 h-3" />
              {testWindowOverride ? t("testOverrideOn") : t("testOverrideOff")}
            </button>

            {/* Mosque Quick Switcher on Desktop */}
            <select
              aria-label={t("selectMosque")}
              value={activeMosque?.id ?? ""}
              onChange={(e) => setActiveMosqueId(e.target.value)}
              className="hidden md:block text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 max-w-[160px]"
            >
              {mosques.map((m) => (
                <option key={m.id} value={m.id}>
                  {lang === "bn" ? m.nameBn || m.name : m.name}
                </option>
              ))}
            </select>

            {/* Install PWA */}
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">PWA</span>
              </button>
            )}

            {/* Language Switch */}
            <button
              type="button"
              onClick={() => setLang(lang === "bn" ? "en" : "bn")}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold"
              aria-label="Toggle language"
            >
              <Languages className="w-3.5 h-3.5 text-emerald-500" />
              {lang === "bn" ? "EN" : "বাং"}
            </button>

            {/* Theme Switch */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>

            {/* Settings link */}
            <Link
              href="/settings"
              className={`p-1.5 rounded-lg border transition ${
                pathname === "/settings"
                  ? "border-emerald-500 bg-emerald-500/15 text-emerald-500"
                  : "border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
              aria-label={t("navSettings")}
            >
              <Settings className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Desktop Sub-Nav */}
        <div className="hidden md:block border-t border-slate-200/70 dark:border-slate-800/70">
          <div className="max-w-5xl mx-auto px-4 flex items-center justify-between h-11">
            <nav className="flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                      active
                        ? "bg-emerald-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </Link>
                );
              })}
              {activeMosque && (
                <Link
                  href={getGateScreenHref(activeMosque.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-teal-600 dark:text-teal-400 hover:bg-teal-500/10 transition"
                >
                  <Monitor className="w-3.5 h-3.5" />
                  {t("navScreen")}
                </Link>
              )}
            </nav>

            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                  mode === "firebase"
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                    : "bg-sky-500/15 text-sky-600 dark:text-sky-300"
                }`}
              >
                {mode === "firebase" ? t("firebaseModeBadge") : t("demoModeBadge")}
              </span>
              {swReady && (
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                  PWA Ready
                </span>
              )}
              {currentUser && (
                <Link
                  href="/settings"
                  className="font-medium text-slate-700 dark:text-slate-200 hover:underline"
                >
                  {currentUser.name}
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5">{children}</main>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#08121b]/95 backdrop-blur-md">
        <div className="grid grid-cols-5 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${
                  active
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <div
                  className={`p-1.5 rounded-xl transition ${
                    active ? "bg-emerald-500/15" : ""
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="truncate max-w-[64px]">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
