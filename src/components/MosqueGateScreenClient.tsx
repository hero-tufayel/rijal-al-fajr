"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Sunrise,
  Users,
} from "lucide-react";
import { formatTimeShort, getMosqueFajrWindow, getTodayDateStr } from "@/lib/fajr";
import { getT } from "@/lib/i18n";
import { useApp } from "@/lib/store";
import { encodeMosqueQR, QR_SLOT_SECONDS } from "@/lib/totp";

export function MosqueGateScreenClient({ mosqueId }: { mosqueId?: string }) {
  const {
    mosques,
    activeMosque,
    checkins,
    lang,
    testWindowOverride,
    setTestWindowOverride,
  } = useApp();

  const t = getT(lang);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [queryMosqueId, setQueryMosqueId] = useState<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      const param = new URLSearchParams(window.location.search).get("mosque");
      if (param) setQueryMosqueId(param);
      setNowMs(Date.now());
    });
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const resolvedId = mosqueId ?? queryMosqueId ?? activeMosque?.id;

  const mosque = useMemo(() => {
    return mosques.find((m) => m.id === resolvedId) ?? activeMosque ?? mosques[0];
  }, [mosques, resolvedId, activeMosque]);

  const nowDate = useMemo(() => (nowMs !== null ? new Date(nowMs) : null), [nowMs]);
  const todayStr = nowDate ? getTodayDateStr(nowDate) : "";

  const fajrWindow = useMemo(() => {
    if (!mosque || !nowDate) return null;
    return getMosqueFajrWindow(
      mosque.lat,
      mosque.lng,
      nowDate,
      mosque.windowMinutesBeforeFajr,
      testWindowOverride
    );
  }, [mosque, nowDate, testWindowOverride]);

  const qrData = useMemo(() => {
    if (!mosque || nowMs === null) return null;
    return encodeMosqueQR(mosque.id, mosque.secretKey, nowMs);
  }, [mosque, nowMs]);

  const todayCheckins = useMemo(() => {
    if (!mosque || !todayStr) return [];
    return checkins
      .filter((c) => c.mosqueId === mosque.id && c.dateStr === todayStr)
      .sort((a, b) => new Date(b.checkedInAt).getTime() - new Date(a.checkedInAt).getTime());
  }, [checkins, mosque, todayStr]);

  if (!mosque || !nowDate || !fajrWindow || !qrData) {
    return (
      <div className="min-h-screen bg-[#040b11] text-slate-300 flex items-center justify-center p-6">
        <div className="text-sm font-mono animate-pulse">Loading Gate Screen...</div>
      </div>
    );
  }

  const progressPct = (qrData.secondsRemaining / QR_SLOT_SECONDS) * 100;
  const goalPct = Math.min(100, Math.round((todayCheckins.length / mosque.dailyGoal) * 100));

  return (
    <div className="min-h-screen bg-[#040b11] text-slate-100 flex flex-col justify-between p-4 sm:p-8">
      {/* Top Bar */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 transition"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="text-xs uppercase tracking-widest text-emerald-400 font-semibold">
              {t("mosqueScreenTitle")}
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold">
              {lang === "bn" ? mosque.nameBn || mosque.name : mosque.name}
            </h1>
            <p className="text-xs text-slate-400">
              {mosque.area}, {mosque.city}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setTestWindowOverride(!testWindowOverride)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
              testWindowOverride
                ? "bg-amber-400 text-slate-950 border-amber-300"
                : "bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800"
            }`}
          >
            {testWindowOverride ? "✓ " + t("testOverrideOn") : t("testOverrideOff")}
          </button>

          <div className="text-right">
            <div className="text-2xl sm:text-4xl font-mono font-bold tracking-tight text-white">
              {nowDate.toLocaleTimeString(lang === "bn" ? "bn-BD" : "en-US", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: true,
              })}
            </div>
            <div className="text-xs text-slate-400">
              {t("fajrTime")}: {formatTimeShort(fajrWindow.fajrTime, lang)} •{" "}
              {t("sunriseTime")}: {formatTimeShort(fajrWindow.sunriseTime, lang)}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split Display */}
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 my-6 items-center">
        {/* Left: Rolling 30s QR Code */}
        <div className="lg:col-span-7 flex flex-col items-center justify-center rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-10 shadow-2xl">
          <div
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold mb-5 ${
              fajrWindow.isOpenEffective
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                : "bg-rose-500/20 text-rose-300 border border-rose-500/30"
            }`}
          >
            {fajrWindow.isOpenEffective ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                {t("fajrWindowOpen")}
              </>
            ) : (
              <>
                <Sunrise className="w-4 h-4" />
                {t("fajrWindowClosed")}
              </>
            )}
          </div>

          <div className="relative p-5 rounded-3xl bg-white shadow-xl">
            <QRCodeSVG
              value={qrData.payload}
              size={260}
              level="M"
              bgColor="#ffffff"
              fgColor="#041b15"
            />
            {!fajrWindow.isOpenEffective && (
              <div className="absolute inset-0 rounded-3xl bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center text-center p-4">
                <ShieldAlert className="w-10 h-10 text-amber-400 mb-2" />
                <div className="text-sm font-bold text-white">{t("fajrWindowClosed")}</div>
                <div className="text-xs text-slate-300 mt-1">
                  {t("windowOpensAt")}: {formatTimeShort(fajrWindow.windowOpenTime, lang)}
                </div>
              </div>
            )}
          </div>

          {/* 30s TOTP Countdown Bar */}
          <div className="w-full max-w-sm mt-6 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                Slot #{qrData.slot}
              </span>
              <span className="text-emerald-300 font-bold text-sm">
                {qrData.secondsRemaining}s / {QR_SLOT_SECONDS}s
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-700 ${
                  qrData.secondsRemaining <= 6 ? "bg-amber-400" : "bg-emerald-500"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-center text-xs text-slate-400 pt-1">
              {t("antiScreenshotNote")}
            </p>
          </div>
        </div>

        {/* Right: Live Mosque Progress & Arrivals */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400" />
                {t("mosqueGoal")}
              </span>
              <span className="text-sm font-mono font-bold text-emerald-400">{goalPct}%</span>
            </div>
            <div className="text-5xl font-extrabold mt-2">
              {todayCheckins.length}
              <span className="text-xl font-normal text-slate-500 ml-2">
                / {mosque.dailyGoal}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden mt-3">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6">
            <h2 className="text-sm font-bold text-slate-300 mb-3">
              {lang === "bn" ? "আজকের সর্বশেষ উপস্থিতি" : "Recent Arrivals Today"}
            </h2>
            {todayCheckins.length === 0 ? (
              <p className="text-xs text-slate-500">
                {lang === "bn" ? "এখনো কেউ চেক-ইন করেনি" : "No check-ins recorded yet today"}
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {todayCheckins.slice(0, 8).map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-800/70 border border-slate-700/50 text-sm"
                  >
                    <div>
                      <span className="font-semibold">{c.memberName}</span>
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">
                        {c.memberGroup}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 font-mono">
                      {formatTimeShort(new Date(c.checkedInAt), lang)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer note */}
      <div className="max-w-6xl w-full mx-auto text-center text-xs text-slate-500">
        Rijal Al-Fajr • Token: <code className="text-slate-400">{qrData.payload}</code>
      </div>
    </div>
  );
}
