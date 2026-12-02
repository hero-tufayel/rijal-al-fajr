"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Html5Qrcode } from "html5-qrcode";
import {
  AlertTriangle,
  Award,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  FlaskConical,
  ShieldCheck,
  Users,
} from "lucide-react";
import { formatTimeShort, getMosqueFajrWindow } from "@/lib/fajr";
import { getT } from "@/lib/i18n";
import { useApp, type CheckinActionResult } from "@/lib/store";
import {
  encodeMosqueQR,
  generateRollingToken,
  getTimeSlot,
  QR_PREFIX,
  verifyMosqueQR,
} from "@/lib/totp";

export default function ScanPage() {
  const {
    lang,
    activeMosque,
    currentUser,
    testWindowOverride,
    setTestWindowOverride,
    performCheckin,
    todayMosqueCheckins,
  } = useApp();

  const t = getT(lang);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState("");

  const [verifiedInfo, setVerifiedInfo] = useState<{
    mosqueName: string;
    slotAgeText: string;
  } | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const [customSelectedIds, setCustomSelectedIds] = useState<string[] | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CheckinActionResult | null>(null);

  const defaultSelectedIds = useMemo(() => {
    if (!currentUser) return [];
    return [currentUser.uid, ...(currentUser.familyMembers?.map((f) => f.id) ?? [])];
  }, [currentUser]);

  const selectedIds = customSelectedIds ?? defaultSelectedIds;

  const fajrWindow = useMemo(() => {
    if (!activeMosque) return null;
    return getMosqueFajrWindow(
      activeMosque.lat,
      activeMosque.lng,
      new Date(),
      activeMosque.windowMinutesBeforeFajr,
      testWindowOverride
    );
  }, [activeMosque, testWindowOverride]);

  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const handlePayloadScanned = useCallback(
    (rawPayload: string) => {
      setResult(null);
      setScanError(null);
      setVerifiedInfo(null);

      if (!activeMosque) return;
      const check = verifyMosqueQR(rawPayload, activeMosque);
      if (!check.valid) {
        if (check.reason === "EXPIRED") {
          setScanError(t("qrExpiredError"));
        } else if (check.reason === "WRONG_MOSQUE") {
          setScanError(t("qrWrongMosqueError"));
        } else {
          setScanError(t("qrInvalidError"));
        }
        return;
      }

      if (fajrWindow && !fajrWindow.isOpenEffective) {
        setScanError(
          `${t("fajrWindowClosed")} — ${t("windowOpensAt")}: ${formatTimeShort(
            fajrWindow.windowOpenTime,
            lang
          )}`
        );
        return;
      }

      setVerifiedInfo({
        mosqueName: lang === "bn" ? activeMosque.nameBn || activeMosque.name : activeMosque.name,
        slotAgeText:
          check.ageSlots === 0
            ? lang === "bn"
              ? "লাইভ স্লট (০–৩০ সেকেন্ড)"
              : "Live slot (0–30s)"
            : lang === "bn"
            ? "গ্রেস স্লট (পূর্ববর্তী ৩০ সেকেন্ড)"
            : "Grace slot (prev 30s)",
      });
      void stopCamera();
    },
    [activeMosque, fajrWindow, lang, stopCamera, t]
  );

  const startCamera = async () => {
    setCameraError(null);
    setScanError(null);
    try {
      const qr = new Html5Qrcode("qr-reader-container");
      scannerRef.current = qr;
      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          handlePayloadScanned(decodedText);
        },
        () => {
          // ignore per-frame scan miss
        }
      );
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? err.message
          : lang === "bn"
          ? "ক্যামেরা চালু করা যায়নি। নিচের ডেমো টেস্ট বাটন ব্যবহার করুন।"
          : "Unable to access camera. Use the demo test buttons below."
      );
      setCameraActive(false);
    }
  };

  const simulateLiveQR = () => {
    if (!activeMosque) return;
    const { payload } = encodeMosqueQR(activeMosque.id, activeMosque.secretKey);
    setManualInput(payload);
    handlePayloadScanned(payload);
  };

  const simulateExpiredScreenshotQR = () => {
    if (!activeMosque) return;
    const oldSlot = getTimeSlot() - 2; // 60 seconds old
    const token = generateRollingToken(activeMosque.id, activeMosque.secretKey, oldSlot);
    const payload = `${QR_PREFIX}|${activeMosque.id}|${oldSlot}|${token}`;
    setManualInput(payload);
    handlePayloadScanned(payload);
  };

  const toggleMemberSelection = (id: string) => {
    setCustomSelectedIds((prev) => {
      const current = prev ?? defaultSelectedIds;
      return current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current, id];
    });
  };

  const handleConfirmCheckin = async () => {
    if (!activeMosque || selectedIds.length === 0) return;
    setSubmitting(true);
    const res = await performCheckin({
      mosqueId: activeMosque.id,
      memberIds: selectedIds,
      method: "QR",
    });
    setResult(res);
    setSubmitting(false);
  };

  if (!activeMosque) return null;

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">{t("scanTitle")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t("scanDesc")}</p>
        </div>

        <button
          type="button"
          onClick={() => setTestWindowOverride(!testWindowOverride)}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
            testWindowOverride
              ? "bg-amber-400 text-slate-950 border-amber-300"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700"
          }`}
        >
          {testWindowOverride ? "✓ " + t("testOverrideOn") : t("testOverrideOff")}
        </button>
      </div>

      {/* Fajr Window Warning if closed */}
      {fajrWindow && !fajrWindow.isOpenEffective && (
        <div className="rounded-2xl p-4 bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
          <Clock className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <div className="font-bold text-amber-600 dark:text-amber-300">
              {t("fajrWindowClosed")} ({t("closedAfterSunrise")})
            </div>
            <p className="text-slate-600 dark:text-slate-300">
              {t("windowOpensAt")}: {formatTimeShort(fajrWindow.windowOpenTime, lang)} •{" "}
              {t("sunriseTime")}: {formatTimeShort(fajrWindow.sunriseTime, lang)}
            </p>
          </div>
        </div>
      )}

      {/* Camera Scanner Card */}
      <section className="rounded-2xl p-4 sm:p-5 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div
          id="qr-reader-container"
          className="w-full min-h-[220px] rounded-xl overflow-hidden bg-slate-950 flex items-center justify-center relative"
        >
          {!cameraActive && (
            <div className="text-center p-6 text-slate-400 space-y-3">
              <Camera className="w-10 h-10 mx-auto text-emerald-500" />
              <p className="text-xs max-w-xs mx-auto">
                {lang === "bn"
                  ? "মসজিদ গেটের স্ক্রিনে থাকা QR কোড স্ক্যান করতে নিচের বাটনে চাপ দিন"
                  : "Tap below to scan the dynamic QR code on the mosque gate tablet"}
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition"
            >
              <Camera className="w-4 h-4" />
              {t("startCamera")}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition"
            >
              <CameraOff className="w-4 h-4" />
              {t("stopCamera")}
            </button>
          )}
        </div>

        {cameraError && (
          <div className="text-xs text-amber-600 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
            {cameraError}
          </div>
        )}

        {/* Simulator / Manual Test Controls */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <FlaskConical className="w-3.5 h-3.5 text-sky-500" />
            {lang === "bn" ? "ক্যামেরা ছাড়াই টেস্ট ও অ্যান্টি-স্ক্রিনশট ভেরিফিকেশন" : "Desktop Test & Anti-Screenshot Verification"}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={simulateLiveQR}
              className="py-2 px-3 rounded-xl bg-sky-600/15 hover:bg-sky-600/25 text-sky-700 dark:text-sky-300 border border-sky-500/30 text-xs font-semibold transition text-left"
            >
              ▶ {t("simulateFromScreen")}
            </button>
            <button
              type="button"
              onClick={simulateExpiredScreenshotQR}
              className="py-2 px-3 rounded-xl bg-rose-600/10 hover:bg-rose-600/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 text-xs font-semibold transition text-left"
            >
              🛡 {t("simulateExpiredQR")}
            </button>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="RAF1|mosque-id|slot|token"
              className="flex-1 text-xs font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
            />
            <button
              type="button"
              onClick={() => handlePayloadScanned(manualInput)}
              className="px-4 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 text-white text-xs font-semibold"
            >
              {lang === "bn" ? "যাচাই" : "Verify"}
            </button>
          </div>
        </div>
      </section>

      {/* Verification Error */}
      {scanError && (
        <div className="rounded-2xl p-4 bg-rose-500/10 border border-rose-500/30 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          <div className="text-sm font-semibold text-rose-600 dark:text-rose-300">
            {scanError}
          </div>
        </div>
      )}

      {/* Step 2: Family Check-in Checklist */}
      {verifiedInfo && currentUser && !result && (
        <section className="rounded-2xl p-5 bg-emerald-950/10 dark:bg-emerald-950/30 border border-emerald-500/40 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold">
              <ShieldCheck className="w-5 h-5" />
              <span>{verifiedInfo.mosqueName}</span>
            </div>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-semibold">
              {verifiedInfo.slotAgeText}
            </span>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <Users className="w-4 h-4 text-emerald-500" />
              {t("selectMembersForCheckin")}
            </div>

            {/* Self */}
            {[
              { id: currentUser.uid, name: currentUser.name, group: currentUser.group, isSelf: true },
              ...(currentUser.familyMembers ?? []).map((fm) => ({
                id: fm.id,
                name: fm.name,
                group: fm.group,
                isSelf: false,
              })),
            ].map((person) => {
              const checked = selectedIds.includes(person.id);
              const alreadyToday = todayMosqueCheckins.some((c) => c.memberId === person.id);
              return (
                <label
                  key={person.id}
                  className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                    checked
                      ? "bg-white dark:bg-slate-900 border-emerald-500"
                      : "bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={alreadyToday}
                      onChange={() => toggleMemberSelection(person.id)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <div>
                      <div className="font-semibold text-sm">
                        {person.name}{" "}
                        {person.isSelf && (
                          <span className="text-[11px] text-emerald-500">
                            ({lang === "bn" ? "আপনি" : "You"})
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">{person.group}</div>
                    </div>
                  </div>
                  {alreadyToday && (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {t("alreadyCheckedIn")}
                    </span>
                  )}
                </label>
              );
            })}
          </div>

          <button
            type="button"
            disabled={submitting || selectedIds.length === 0}
            onClick={handleConfirmCheckin}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-sm transition"
          >
            {submitting ? "..." : t("confirmCheckin")}
          </button>
        </section>
      )}

      {/* Check-in Result Celebration */}
      {result && (
        <section className="rounded-2xl p-5 bg-emerald-500/15 border border-emerald-500/40 space-y-3">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-base">
            <CheckCircle2 className="w-6 h-6" />
            {t("checkInSuccess")}
          </div>

          {result.checkedInNames.length > 0 && (
            <div className="text-sm">
              {lang === "bn" ? "উপস্থিতি নিশ্চিত হয়েছে:" : "Checked in:"}{" "}
              <span className="font-bold">{result.checkedInNames.join(", ")}</span>
            </div>
          )}

          {result.alreadyCheckedInNames.length > 0 && (
            <div className="text-xs text-slate-600 dark:text-slate-300">
              {t("alreadyCheckedIn")}: {result.alreadyCheckedInNames.join(", ")}
            </div>
          )}

          {result.unlockedFortyDayNames.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center gap-2 text-amber-700 dark:text-amber-300 font-bold text-sm">
              <Award className="w-5 h-5" />
              {t("completedBadge")} — {result.unlockedFortyDayNames.join(", ")}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <Link
              href="/leaderboard"
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
            >
              {t("navPodium")}
            </Link>
            <Link
              href="/"
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              {t("navHome")}
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
