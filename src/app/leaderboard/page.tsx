"use client";

import React, { useMemo, useState } from "react";
import { Award, Clock, Crown, Flame, Medal, Trophy } from "lucide-react";
import { formatTimeShort, getTodayDateStr } from "@/lib/fajr";
import { getT } from "@/lib/i18n";
import { rankMembersByGroup } from "@/lib/ranking";
import { useApp } from "@/lib/store";
import type { AgeGroup, RankedMember } from "@/lib/types";

export default function LeaderboardPage() {
  const { lang, activeMosque, users, checkins } = useApp();
  const t = getT(lang);
  const [group, setGroup] = useState<AgeGroup>("YOUTH");

  const ranked = useMemo(() => {
    if (!activeMosque) return [];
    return rankMembersByGroup(users, checkins, activeMosque.id, group, getTodayDateStr());
  }, [users, checkins, activeMosque, group]);

  const top3 = ranked.slice(0, 3);
  const podiumOrder: Array<{ member: RankedMember | undefined; place: 1 | 2 | 3 }> = [
    { member: top3[1], place: 2 },
    { member: top3[0], place: 1 },
    { member: top3[2], place: 3 },
  ];

  const groupLabels: Record<AgeGroup, string> = {
    KIDS: t("kids"),
    YOUTH: t("youth"),
    ADULTS: t("adults"),
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            {t("podiumTitle")}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("tieBreakerRule")}
          </p>
        </div>

        {/* Group Selector Tabs */}
        <div className="inline-flex rounded-xl p-1 bg-slate-200/80 dark:bg-slate-800/80">
          {(["KIDS", "YOUTH", "ADULTS"] as AgeGroup[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                group === g
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {groupLabels[g]}
            </button>
          ))}
        </div>
      </div>

      {/* Olympic 1st / 2nd / 3rd Podium */}
      {ranked.length > 0 ? (
        <section className="rounded-2xl p-5 bg-gradient-to-b from-slate-900 via-slate-900 to-emerald-950/80 text-white border border-slate-800 shadow-lg">
          <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end pt-4">
            {podiumOrder.map(({ member, place }) => {
              if (!member) {
                return (
                  <div
                    key={place}
                    className="h-28 rounded-2xl border border-dashed border-slate-700/60 flex items-center justify-center text-xs text-slate-500"
                  >
                    #{place}
                  </div>
                );
              }
              const isFirst = place === 1;
              const isSecond = place === 2;
              const pedestalHeight = isFirst ? "min-h-[185px]" : isSecond ? "min-h-[155px]" : "min-h-[135px]";
              const ringColor = isFirst
                ? "border-amber-400/60 bg-gradient-to-b from-amber-500/20 to-amber-900/10"
                : isSecond
                ? "border-slate-300/40 bg-gradient-to-b from-slate-400/15 to-slate-800/30"
                : "border-orange-400/40 bg-gradient-to-b from-orange-500/15 to-slate-800/30";

              return (
                <div
                  key={member.id}
                  className={`rounded-2xl border p-3 sm:p-4 flex flex-col justify-between text-center ${pedestalHeight} ${ringColor}`}
                >
                  <div>
                    <div className="flex justify-center mb-1.5">
                      {isFirst ? (
                        <Crown className="w-7 h-7 text-amber-400" />
                      ) : (
                        <Medal
                          className={`w-6 h-6 ${
                            isSecond ? "text-slate-300" : "text-orange-400"
                          }`}
                        />
                      )}
                    </div>
                    <div className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                      #{place}
                    </div>
                    <div className="font-bold text-xs sm:text-sm truncate mt-0.5">
                      {member.name}
                    </div>
                  </div>

                  <div className="mt-3 space-y-1">
                    <div className="text-lg sm:text-2xl font-extrabold text-emerald-300">
                      {member.totalDays}
                      <span className="text-[10px] font-normal text-slate-300 ml-1">
                        {t("daysUnit")}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 flex items-center justify-center gap-2">
                      <span>🔥 {member.currentStreak}</span>
                      <span>🏆 {member.longestStreak}</span>
                    </div>
                    {member.tieBreakerNote && (
                      <div className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-amber-300 truncate">
                        {member.tieBreakerNote === "EARLIER_ARRIVAL"
                          ? t("tieEarlierArrival")
                          : t("tieLongestStreak")}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="rounded-2xl p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
          {lang === "bn" ? "এই গ্রুপে কোনো সদস্য পাওয়া যায়নি।" : "No members in this group yet."}
        </div>
      )}

      {/* Detailed Rankings List */}
      {ranked.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
            {ranked.map((m) => (
              <div
                key={m.id}
                className="p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 ${
                      m.rank === 1
                        ? "bg-amber-500/20 text-amber-500"
                        : m.rank === 2
                        ? "bg-slate-400/20 text-slate-400"
                        : m.rank === 3
                        ? "bg-orange-500/20 text-orange-400"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                    }`}
                  >
                    {m.rank}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm flex items-center gap-1.5 truncate">
                      {m.name}
                      {m.completedFortyDays && (
                        <Award className="w-4 h-4 text-amber-500 shrink-0" />
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Flame className="w-3 h-3 text-orange-500" />
                        {t("currentStreak")}: {m.currentStreak}
                      </span>
                      <span>•</span>
                      <span>
                        {t("longestStreak")}: {m.longestStreak}
                      </span>
                      {(m.earliestTodayCheckedInAt || m.latestCheckedInAt) && (
                        <>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Clock className="w-3 h-3 text-emerald-500" />
                            {formatTimeShort(
                              new Date(m.earliestTodayCheckedInAt ?? m.latestCheckedInAt!),
                              lang
                            )}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {m.tieBreakerNote && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 font-semibold">
                      {m.tieBreakerNote === "EARLIER_ARRIVAL"
                        ? t("tieEarlierArrival")
                        : t("tieLongestStreak")}
                    </span>
                  )}
                  <div className="text-right">
                    <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                      {m.totalDays} {t("daysUnit")}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
