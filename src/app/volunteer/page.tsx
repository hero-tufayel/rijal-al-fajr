"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { QRCodeSVG } from "qrcode.react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardCheck,
  Printer,
  QrCode,
  Search,
  UserPlus,
} from "lucide-react";
import { getMosqueFajrWindow } from "@/lib/fajr";
import { getT } from "@/lib/i18n";
import { flattenMosqueMembers } from "@/lib/ranking";
import { useApp } from "@/lib/store";
import { encodeMemberCardQR, parseMemberCardQR } from "@/lib/totp";
import type { AgeGroup } from "@/lib/types";

type TabType = "LIST" | "SCAN_CARD" | "PRINT_CARDS";

export default function VolunteerPage() {
  const {
    lang,
    activeMosque,
    users,
    todayMosqueCheckins,
    testWindowOverride,
    setTestWindowOverride,
    performCheckin,
    addPhoneFreeMember,
  } = useApp();

  const t = getT(lang);
  const [tab, setTab] = useState<TabType>("LIST");
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<"ALL" | AgeGroup>("ALL");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Register new phone-free member
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newGroup, setNewGroup] = useState<AgeGroup>("KIDS");

  // Card Scanner state
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  const members = useMemo(() => {
    if (!activeMosque) return [];
    return flattenMosqueMembers(users, activeMosque.id);
  }, [users, activeMosque]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (groupFilter !== "ALL" && m.group !== groupFilter) return false;
      if (q && !m.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [members, search, groupFilter]);

  const checkedSet = useMemo(() => {
    return new Set(todayMosqueCheckins.map((c) => c.memberId));
  }, [todayMosqueCheckins]);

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
        // ignore
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        if (scannerRef.current.isScanning) {
          void scannerRef.current.stop().catch(() => {});
        }
        try {
          scannerRef.current.clear();
        } catch {
          // ignore
        }
        scannerRef.current = null;
      }
    };
  }, []);

  const switchTab = (nextTab: TabType) => {
    if (nextTab !== "SCAN_CARD" && cameraActive) {
      void stopCamera();
    }
    setTab(nextTab);
  };

  const handleMarkPresent = async (memberId: string, method: "ATTENDANCE_LIST" | "CARD") => {
    if (!activeMosque) return;
    setErrorMsg(null);
    setStatusMsg(null);

    if (fajrWindow && !fajrWindow.isOpenEffective) {
      setErrorMsg(t("fajrWindowClosed"));
      return;
    }

    const res = await performCheckin({
      mosqueId: activeMosque.id,
      memberIds: [memberId],
      method,
    });
    if (res.checkedInNames.length > 0) {
      setStatusMsg(`${t("checkInSuccess")} (${res.checkedInNames.join(", ")})`);
    } else if (res.alreadyCheckedInNames.length > 0) {
      setStatusMsg(`${t("alreadyCheckedIn")}: ${res.alreadyCheckedInNames.join(", ")}`);
    }
  };

  const handleCardPayload = async (raw: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const parsed = parseMemberCardQR(raw);
    if (!parsed.valid || !parsed.memberId) {
      setErrorMsg(t("qrInvalidError"));
      return;
    }
    if (activeMosque && parsed.mosqueId !== activeMosque.id) {
      setErrorMsg(t("qrWrongMosqueError"));
      return;
    }
    await handleMarkPresent(parsed.memberId, "CARD");
  };

  const startCardCamera = async () => {
    setErrorMsg(null);
    try {
      const qr = new Html5Qrcode("card-qr-reader");
      scannerRef.current = qr;
      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (txt) => {
          void handleCardPayload(txt);
        },
        () => {}
      );
      setCameraActive(true);
    } catch {
      setErrorMsg(
        lang === "bn"
          ? "ক্যামেরা চালু করা যায়নি। নিচের কার্ড থেকে ডেমো স্ক্যান টেস্ট করুন।"
          : "Camera unavailable. Use the test scan buttons below."
      );
    }
  };

  const handleAddPhoneFree = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMosque || !newName.trim()) return;
    await addPhoneFreeMember(newName, newGroup, activeMosque.id);
    setNewName("");
    setShowAddForm(false);
  };

  if (!activeMosque) return null;

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-emerald-500" />
            {t("volunteerTitle")}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("volunteerDesc")}
          </p>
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

      {/* Tabs */}
      <div className="no-print inline-flex flex-wrap rounded-xl p-1 bg-slate-200/80 dark:bg-slate-800/80 gap-1">
        <button
          type="button"
          onClick={() => switchTab("LIST")}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
            tab === "LIST"
              ? "bg-emerald-600 text-white"
              : "text-slate-600 dark:text-slate-300"
          }`}
        >
          {t("listTab")}
        </button>
        <button
          type="button"
          onClick={() => switchTab("SCAN_CARD")}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
            tab === "SCAN_CARD"
              ? "bg-emerald-600 text-white"
              : "text-slate-600 dark:text-slate-300"
          }`}
        >
          {t("scanCardTab")}
        </button>
        <button
          type="button"
          onClick={() => switchTab("PRINT_CARDS")}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
            tab === "PRINT_CARDS"
              ? "bg-emerald-600 text-white"
              : "text-slate-600 dark:text-slate-300"
          }`}
        >
          {t("printedCards")}
        </button>
      </div>

      {/* Alerts */}
      {statusMsg && (
        <div className="no-print rounded-xl p-3 bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="no-print rounded-xl p-3 bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: Attendance List */}
      {tab === "LIST" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("searchMember")}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>

            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value as "ALL" | AgeGroup)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
            >
              <option value="ALL">ALL</option>
              <option value="KIDS">KIDS</option>
              <option value="YOUTH">YOUTH</option>
              <option value="ADULTS">ADULTS</option>
            </select>

            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
            >
              <UserPlus className="w-4 h-4" />
              {lang === "bn" ? "ফোনবিহীন সদস্য যোগ" : "Add Phone-Free Member"}
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddPhoneFree}
              className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap gap-2"
            >
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={lang === "bn" ? "সদস্য বা শিশুর নাম" : "Member / Child Name"}
                className="flex-1 min-w-[180px] text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
              />
              <select
                value={newGroup}
                onChange={(e) => setNewGroup(e.target.value as AgeGroup)}
                className="text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
              >
                <option value="KIDS">KIDS</option>
                <option value="YOUTH">YOUTH</option>
                <option value="ADULTS">ADULTS</option>
              </select>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
              >
                {lang === "bn" ? "যোগ করুন" : "Create"}
              </button>
            </form>
          )}

          <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 divide-y divide-slate-200/70 dark:divide-slate-800 overflow-hidden">
            {filteredMembers.map((m) => {
              const present = checkedSet.has(m.id);
              return (
                <div
                  key={m.id}
                  className="p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-sm flex items-center gap-2">
                      {m.name}
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                        {m.group}
                      </span>
                      {m.isPhoneFreeMember && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-300 font-semibold">
                          Card/List
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      🔥 {m.currentStreak} {t("daysUnit")} • 🏆 {m.longestStreak} {t("daysUnit")}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={present}
                    onClick={() => handleMarkPresent(m.id, "ATTENDANCE_LIST")}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                      present
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 cursor-default"
                        : "bg-emerald-600 hover:bg-emerald-500 text-white"
                    }`}
                  >
                    {present ? t("markedPresent") : t("markPresent")}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Scan Printed Card */}
      {tab === "SCAN_CARD" && (
        <div className="rounded-2xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div
            id="card-qr-reader"
            className="w-full min-h-[200px] rounded-xl bg-slate-950 flex items-center justify-center overflow-hidden"
          >
            {!cameraActive && (
              <div className="text-center text-slate-400 p-6">
                <QrCode className="w-10 h-10 mx-auto text-emerald-500 mb-2" />
                <p className="text-xs">
                  {lang === "bn"
                    ? "সদস্যের প্রিন্টেড QR কার্ড স্ক্যান করুন"
                    : "Scan a member's printed QR card"}
                </p>
              </div>
            )}
          </div>

          <div className="flex gap-2">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCardCamera}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
              >
                <Camera className="w-4 h-4" />
                {t("startCamera")}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-rose-600 text-white text-sm font-semibold"
              >
                <CameraOff className="w-4 h-4" />
                {t("stopCamera")}
              </button>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-500 mb-2">
              {lang === "bn" ? "দ্রুত ডেমো কার্ড স্ক্যান:" : "Quick Demo Card Scan:"}
            </div>
            <div className="flex flex-wrap gap-2">
              {members.slice(0, 5).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleCardPayload(encodeMemberCardQR(activeMosque.id, m.id))}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500/20 text-xs font-semibold transition"
                >
                  🪪 {m.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Printable QR Cards */}
      {tab === "PRINT_CARDS" && (
        <div className="space-y-4">
          <div className="no-print flex items-center justify-between">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === "bn"
                ? "বাচ্চা ও বয়স্কদের জন্য প্রিন্ট করে ল্যামিনেট করা কার্ড"
                : "Print and laminate these personal QR cards for kids and elders"}
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
            >
              <Printer className="w-4 h-4" />
              {t("printCards")}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {members.map((m) => {
              const cardPayload = encodeMemberCardQR(activeMosque.id, m.id);
              return (
                <div
                  key={m.id}
                  className="rounded-2xl p-4 bg-white text-slate-900 border-2 border-emerald-600/40 flex items-center justify-between gap-3 shadow-sm break-inside-avoid"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-emerald-700">
                      Rijal Al-Fajr Card
                    </div>
                    <div className="font-extrabold text-sm truncate mt-0.5">{m.name}</div>
                    <div className="text-[11px] text-slate-600">
                      {activeMosque.name}
                    </div>
                    <div className="mt-1 inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      {m.group}
                    </div>
                  </div>
                  <div className="p-1.5 bg-white rounded-lg border border-slate-200 shrink-0">
                    <QRCodeSVG value={cardPayload} size={76} level="M" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
