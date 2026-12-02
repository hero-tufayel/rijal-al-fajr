"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  BellRing,
  CheckCircle2,
  Clock,
  Flame,
  Monitor,
  Plus,
  QrCode,
  ShieldCheck,
  Sunrise,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import {
  formatMinutesAsHours,
  formatTimeShort,
  getMosqueFajrWindow,
  getTodayDateStr,
} from "@/lib/fajr";
import { getT } from "@/lib/i18n";
import { FORTY_DAY_TARGET } from "@/lib/ranking";
import { getGateScreenHref } from "@/lib/seedData";
import { useApp } from "@/lib/store";
import type { AgeGroup } from "@/lib/types";

export default function HomePage() {
  const {
    ready,
    lang,
    activeMosque,
    currentUser,
    users,
    todayMosqueCheckins,
    testWindowOverride,
    setTestWindowOverride,
    toggleAwakeToday,
    addFamilyMember,
    setBuddy,
  } = useApp();

  const t = getT(lang);
  const [now, setNow] = useState<Date>(() => new Date());
  const [showAddFamily, setShowAddFamily] = useState(false);
  const [famName, setFamName] = useState("");
  const [famGroup, setFamGroup] = useState<AgeGroup>("KIDS");

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const fajrWindow = useMemo(() => {
    if (!activeMosque) return null;
    return getMosqueFajrWindow(
      activeMosque.lat,
      activeMosque.lng,
      now,
      activeMosque.windowMinutesBeforeFajr,
      testWindowOverride
    );
  }, [activeMosque, now, testWindowOverride]);

  const todayStr = getTodayDateStr(now);
  const checkedInToday = Boolean(
    currentUser &&
      todayMosqueCheckins.some((c) => c.memberId === currentUser.uid)
  );
  const isAwakeToday = Boolean(
    currentUser?.isAwakeToday && currentUser?.awakeUpdatedDate === todayStr
  );

  const buddyUser = useMemo(() => {
    if (!currentUser?.buddyUid) return null;
    return users.find((u) => u.uid === currentUser.buddyUid) ?? null;
  }, [currentUser, users]);

  const buddyCheckedIn = Boolean(
    buddyUser && todayMosqueCheckins.some((c) => c.memberId === buddyUser.uid)
  );
  const buddyAwake = Boolean(
    buddyUser?.isAwakeToday && buddyUser?.awakeUpdatedDate === todayStr
  );

  const mosqueFellows = useMemo(() => {
    return users.filter(
      (u) =>
        u.homeMosqueId === activeMosque?.id &&
        u.uid !== currentUser?.uid &&
        !u.isPhoneFreeMember
    );
  }, [users, activeMosque, currentUser]);

  const goalPct = activeMosque
    ? Math.min(100, Math.round((todayMosqueCheckins.length / activeMosque.dailyGoal) * 100))
    : 0;

  const challengeProgress = currentUser
    ? Math.min(100, Math.round((currentUser.currentStreak / FORTY_DAY_TARGET) * 100))
    : 0;

  if (!ready || !activeMosque || !fajrWindow) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-36 rounded-2xl bg-slate-200 dark:bg-slate-800/60" />
        <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800/60" />
      </div>
    );
  }

  const handleAddFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!famName.trim()) return;
    await addFamilyMember(famName, famGroup);
    setFamName("");
    setShowAddFamily(false);
  };

  return (
    <div className="space-y-5">
      {/* Fajr Window Status Banner */}
      <section
        className={`rounded-2xl p-4 sm:p-5 border transition ${
          fajrWindow.isOpenEffective
            ? "bg-gradient-to-br from-emerald-950/90 via-teal-950/80 to-slate-900 text-white border-emerald-500/40 shadow-lg shadow-emerald-950/20"
            : "bg-white dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 shadow-sm"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  fajrWindow.isOpenEffective
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                    : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {fajrWindow.isOpenEffective ? t("fajrWindowOpen") : t("fajrWindowClosed")}
              </span>
              {testWindowOverride && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500 text-slate-950">
                  {t("testOverrideOn")}
                </span>
              )}
            </div>
            <h1 className="text-lg sm:text-xl font-bold mt-1">
              {lang === "bn" ? activeMosque.nameBn || activeMosque.name : activeMosque.name}
            </h1>
            <p
              className={`text-xs ${
                fajrWindow.isOpenEffective
                  ? "text-emerald-100/80"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {activeMosque.area}, {activeMosque.city} ({activeMosque.lat.toFixed(3)},{" "}
              {activeMosque.lng.toFixed(3)})
            </p>
          </div>

          <button
            type="button"
            onClick={() => setTestWindowOverride(!testWindowOverride)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
              testWindowOverride
                ? "bg-amber-400 text-slate-950 border-amber-300"
                : fajrWindow.isOpenEffective
                ? "bg-white/10 text-white border-white/20 hover:bg-white/20"
                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700"
            }`}
          >
            {testWindowOverride ? "✓ " + t("testOverrideOn") : t("testOverrideOff")}
          </button>
        </div>

        {/* Adhan Times Grid */}
        <div className="grid grid-cols-3 gap-2.5 mt-4">
          <div
            className={`rounded-xl p-2.5 ${
              fajrWindow.isOpenEffective
                ? "bg-white/10"
                : "bg-slate-100 dark:bg-slate-800/70"
            }`}
          >
            <div className="text-[11px] opacity-75">{t("windowOpensAt")}</div>
            <div className="text-sm sm:text-base font-bold mt-0.5">
              {formatTimeShort(fajrWindow.windowOpenTime, lang)}
            </div>
          </div>
          <div
            className={`rounded-xl p-2.5 ${
              fajrWindow.isOpenEffective
                ? "bg-white/10"
                : "bg-slate-100 dark:bg-slate-800/70"
            }`}
          >
            <div className="text-[11px] opacity-75">{t("fajrTime")}</div>
            <div className="text-sm sm:text-base font-bold mt-0.5">
              {formatTimeShort(fajrWindow.fajrTime, lang)}
            </div>
          </div>
          <div
            className={`rounded-xl p-2.5 ${
              fajrWindow.isOpenEffective
                ? "bg-white/10"
                : "bg-slate-100 dark:bg-slate-800/70"
            }`}
          >
            <div className="text-[11px] opacity-75 flex items-center gap-1">
              <Sunrise className="w-3 h-3 text-amber-400" />
              {t("sunriseTime")}
            </div>
            <div className="text-sm sm:text-base font-bold mt-0.5">
              {formatTimeShort(fajrWindow.sunriseTime, lang)}
            </div>
          </div>
        </div>

        <div className="mt-3 text-xs flex flex-wrap items-center justify-between gap-2">
          <span
            className={
              fajrWindow.isOpenEffective
                ? "text-emerald-200"
                : "text-slate-600 dark:text-slate-400"
            }
          >
            {fajrWindow.isOpenNaturally
              ? `${t("closesIn")}: ${formatMinutesAsHours(fajrWindow.minutesUntilClose, lang)}`
              : `${t("opensIn")}: ${formatMinutesAsHours(fajrWindow.minutesUntilOpen, lang)} (${t(
                  "closedAfterSunrise"
                )})`}
          </span>
          <Link
            href={getGateScreenHref(activeMosque.id)}
            className={`inline-flex items-center gap-1.5 font-semibold underline-offset-4 hover:underline ${
              fajrWindow.isOpenEffective
                ? "text-amber-300"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            {t("openGateScreen")}
          </Link>
        </div>
      </section>

      {/* User Hero: Streak + Primary Scan Action */}
      {currentUser ? (
        <section className="rounded-2xl p-4 sm:p-5 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span>{currentUser.group}</span>
                <span>•</span>
                <span>{currentUser.role}</span>
              </div>
              <h2 className="text-xl font-bold mt-0.5 flex items-center gap-2">
                {currentUser.name}
                {currentUser.completedFortyDayChallenge && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-300 text-xs font-semibold">
                    <Award className="w-3.5 h-3.5" />
                    40d
                  </span>
                )}
              </h2>
            </div>

            <Link
              href="/scan"
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition ${
                checkedInToday
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                  : "bg-emerald-600 hover:bg-emerald-500 text-white"
              }`}
            >
              {checkedInToday ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  {t("alreadyCheckedIn")}
                </>
              ) : (
                <>
                  <QrCode className="w-4 h-4" />
                  {t("scanMosqueQR")}
                </>
              )}
            </Link>
          </div>

          {/* 3 Streak Stats */}
          <div className="grid grid-cols-3 gap-3 mt-4">
            <div className="rounded-xl p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-orange-500" />
                {t("currentStreak")}
              </div>
              <div className="text-2xl font-extrabold mt-1">
                {currentUser.currentStreak}
                <span className="text-xs font-normal text-slate-500 ml-1">{t("daysUnit")}</span>
              </div>
            </div>

            <div className="rounded-xl p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                {t("longestStreak")}
              </div>
              <div className="text-2xl font-extrabold mt-1">
                {currentUser.longestStreak}
                <span className="text-xs font-normal text-slate-500 ml-1">{t("daysUnit")}</span>
              </div>
            </div>

            <div className="rounded-xl p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                {t("totalDays")}
              </div>
              <div className="text-2xl font-extrabold mt-1">
                {currentUser.totalAttendanceDays}
                <span className="text-xs font-normal text-slate-500 ml-1">{t("daysUnit")}</span>
              </div>
            </div>
          </div>

          {/* 40-Day Challenge Progress */}
          <div className="mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-500" />
                {t("fortyDayChallenge")}
              </span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {Math.min(currentUser.currentStreak, FORTY_DAY_TARGET)} / {FORTY_DAY_TARGET}{" "}
                {t("daysUnit")}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-500"
                style={{ width: `${challengeProgress}%` }}
              />
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-3">
            {lang === "bn"
              ? "চেক-ইন ও স্ট্রিক দেখতে অনুগ্রহ করে লগইন করুন বা ডেমো অ্যাকাউন্ট নির্বাচন করুন।"
              : "Please sign in or select a demo account to track streaks and check in."}
          </p>
          <Link
            href="/settings"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
          >
            {t("switchAccount")}
          </Link>
        </section>
      )}

      {/* Grid: Awake + Buddy & Mosque Goal */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* I'm Awake + Fajr Buddy */}
        {currentUser && (
          <section className="rounded-2xl p-4 sm:p-5 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-sm flex items-center gap-1.5">
                  <BellRing className="w-4 h-4 text-amber-500" />
                  {t("fajrBuddy")}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === "bn"
                    ? "ফজরের আগে জেগে বন্ধুকে সিগন্যাল দিন"
                    : "Tap when awake to nudge your Fajr buddy"}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleAwakeToday}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                  isAwakeToday
                    ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40"
                    : "bg-amber-500 hover:bg-amber-400 text-slate-950"
                }`}
              >
                {isAwakeToday ? t("awakeConfirmed") : t("imAwake")}
              </button>
            </div>

            <div className="rounded-xl p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
              <div className="flex items-center justify-between gap-2">
                <select
                  aria-label={t("fajrBuddy")}
                  value={currentUser.buddyUid ?? ""}
                  onChange={(e) => setBuddy(e.target.value || null)}
                  className="text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 flex-1"
                >
                  <option value="">
                    {lang === "bn" ? "-- ফজর সাথী নির্বাচন করুন --" : "-- Select Fajr Buddy --"}
                  </option>
                  {mosqueFellows.map((f) => (
                    <option key={f.uid} value={f.uid}>
                      {f.name} ({f.group})
                    </option>
                  ))}
                </select>
                {buddyUser && (
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                      buddyCheckedIn
                        ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-300"
                        : buddyAwake
                        ? "bg-amber-500/20 text-amber-600 dark:text-amber-300"
                        : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {buddyCheckedIn
                      ? t("buddyCheckedIn")
                      : buddyAwake
                      ? t("buddyAwake")
                      : t("buddySleeping")}
                  </span>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Mosque Daily Goal */}
        <section className="rounded-2xl p-4 sm:p-5 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-500" />
                {t("mosqueGoal")}
              </h3>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                {t("consistency")}: {activeMosque.consistencyScore}%
              </span>
            </div>

            <div className="mt-3 flex items-baseline justify-between">
              <div className="text-2xl font-extrabold">
                {todayMosqueCheckins.length}
                <span className="text-sm font-normal text-slate-500 ml-1">
                  / {activeMosque.dailyGoal}
                </span>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {goalPct}%
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden mt-2">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/leaderboard"
              className="flex-1 text-center py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold transition"
            >
              {t("navPodium")}
            </Link>
            <Link
              href={getGateScreenHref(activeMosque.id)}
              className="flex-1 text-center py-2 px-3 rounded-xl bg-teal-600/15 text-teal-700 dark:text-teal-300 hover:bg-teal-600/25 text-xs font-semibold transition"
            >
              {t("navScreen")}
            </Link>
          </div>
        </section>
      </div>

      {/* Family Sub-profiles */}
      {currentUser && (
        <section className="rounded-2xl p-4 sm:p-5 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-sky-500" />
                {t("familyProfiles")}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === "bn"
                  ? "একটি QR স্ক্যান করেই নিজের সাথে সন্তানদের চেক-ইন করুন"
                  : "Check in yourself and your children together with one QR scan"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddFamily(!showAddFamily)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5" />
              {lang === "bn" ? "যোগ করুন" : "Add"}
            </button>
          </div>

          {showAddFamily && (
            <form
              onSubmit={handleAddFamily}
              className="mb-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap gap-2"
            >
              <input
                type="text"
                required
                value={famName}
                onChange={(e) => setFamName(e.target.value)}
                placeholder={lang === "bn" ? "সন্তানের নাম (যেমন: ইব্রাহিম, ৮ বছর)" : "Child / member name"}
                className="flex-1 min-w-[180px] text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
              <select
                value={famGroup}
                onChange={(e) => setFamGroup(e.target.value as AgeGroup)}
                className="text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
              >
                <option value="KIDS">KIDS</option>
                <option value="YOUTH">YOUTH</option>
                <option value="ADULTS">ADULTS</option>
              </select>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold"
              >
                {lang === "bn" ? "সংরক্ষণ" : "Save"}
              </button>
            </form>
          )}

          {currentUser.familyMembers.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === "bn"
                ? "এখনো কোনো ফ্যামিলি মেম্বার যুক্ত করা হয়নি।"
                : "No family members added yet."}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {currentUser.familyMembers.map((fm) => {
                const fmCheckedToday = todayMosqueCheckins.some(
                  (c) => c.memberId === fm.id
                );
                return (
                  <div
                    key={fm.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/50"
                  >
                    <div>
                      <div className="font-semibold text-sm flex items-center gap-2">
                        {fm.name}
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-300 font-bold">
                          {fm.group}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        🔥 {fm.currentStreak} {t("daysUnit")} • 🏆 {fm.longestStreak}{" "}
                        {t("daysUnit")}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                        fmCheckedToday
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                          : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {fmCheckedToday
                        ? lang === "bn"
                          ? "উপস্থিত ✓"
                          : "Present ✓"
                        : lang === "bn"
                        ? "অপেক্ষমাণ"
                        : "Pending"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
