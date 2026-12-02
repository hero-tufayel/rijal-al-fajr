"use client";

import React, { useMemo } from "react";
import { Award, Calendar, Flame, Gift, Sparkles } from "lucide-react";
import { getT } from "@/lib/i18n";
import { flattenMosqueMembers, FORTY_DAY_TARGET } from "@/lib/ranking";
import { useApp } from "@/lib/store";

export default function HonourPage() {
  const { lang, activeMosque, users } = useApp();
  const t = getT(lang);

  const allPeople = useMemo(() => {
    return flattenMosqueMembers(users);
  }, [users]);

  const honourGraduates = useMemo(() => {
    return allPeople
      .filter(
        (p) =>
          p.completedFortyDayChallenge ||
          p.longestStreak >= FORTY_DAY_TARGET ||
          p.currentStreak >= FORTY_DAY_TARGET
      )
      .sort((a, b) => b.longestStreak - a.longestStreak);
  }, [allPeople]);

  const inPursuit = useMemo(() => {
    return allPeople
      .filter(
        (p) =>
          !p.completedFortyDayChallenge &&
          p.longestStreak < FORTY_DAY_TARGET &&
          p.currentStreak > 0
      )
      .sort((a, b) => b.currentStreak - a.currentStreak)
      .slice(0, 6);
  }, [allPeople]);

  if (!activeMosque) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Award className="w-6 h-6 text-amber-500" />
          {t("honourTitle")}
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t("honourDesc")}</p>
      </div>

      {/* Active Challenge Banner */}
      <section className="rounded-2xl p-5 bg-gradient-to-br from-amber-500/15 via-emerald-500/10 to-slate-900/5 dark:to-slate-900 border border-amber-500/30 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] uppercase tracking-wider font-bold text-amber-600 dark:text-amber-400">
              {lang === "bn" ? activeMosque.nameBn || activeMosque.name : activeMosque.name}
            </div>
            <h2 className="text-lg font-extrabold mt-0.5">
              {lang === "bn"
                ? activeMosque.activeChallenge.titleBn || activeMosque.activeChallenge.title
                : activeMosque.activeChallenge.title}
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold">
            <Calendar className="w-3.5 h-3.5" />
            {activeMosque.activeChallenge.startDate} → {activeMosque.activeChallenge.endDate}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-bold flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
            <Gift className="w-4 h-4 text-emerald-500" />
            {lang === "bn" ? "পুরস্কার ও সম্মাননা:" : "Challenge Prizes:"}
          </div>
          <div className="flex flex-wrap gap-2">
            {activeMosque.activeChallenge.prizes.map((p, i) => (
              <span
                key={i}
                className="text-xs px-3 py-1 rounded-xl bg-white/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 font-medium"
              >
                {p}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Roll of Honour Wall */}
      <section className="space-y-3">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-500" />
          Roll of Honour ({honourGraduates.length})
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {honourGraduates.map((g) => (
            <div
              key={g.id}
              className="rounded-2xl p-4 bg-white dark:bg-slate-900 border-2 border-amber-500/40 shadow-sm flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center font-extrabold shadow">
                  40
                </div>
                <div>
                  <div className="font-bold text-sm">{g.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {g.group} • {t("longestStreak")}: {g.longestStreak} {t("daysUnit")}
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300">
                {g.honourCompletedAt ?? "Verified"}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* In Pursuit */}
      <section className="space-y-3">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Flame className="w-4 h-4 text-orange-500" />
          {lang === "bn" ? "৪০ দিনের পথে এগিয়ে আছেন" : "In Pursuit of 40 Days"}
        </h2>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-200/70 dark:divide-slate-800">
          {inPursuit.map((p) => {
            const pct = Math.min(100, Math.round((p.currentStreak / FORTY_DAY_TARGET) * 100));
            return (
              <div key={p.id} className="p-3.5 space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold">
                    {p.name}{" "}
                    <span className="text-[11px] text-slate-500 font-normal">({p.group})</span>
                  </span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {p.currentStreak} / {FORTY_DAY_TARGET}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
