import { getTodayDateStr, getYesterdayDateStr } from "./fajr";
import type { AgeGroup, Checkin, RankedMember, UserProfile } from "./types";

export const FORTY_DAY_TARGET = 40;

export function calculateUpdatedStreaks(
  currentStreak: number,
  longestStreak: number,
  lastCheckinDate: string | null,
  checkinDateStr: string
): { currentStreak: number; longestStreak: number; isNewDay: boolean } {
  if (lastCheckinDate === checkinDateStr) {
    return {
      currentStreak,
      longestStreak: Math.max(longestStreak, currentStreak),
      isNewDay: false,
    };
  }

  const yesterdayStr = getYesterdayDateStr(checkinDateStr);
  const nextCurrent = lastCheckinDate === yesterdayStr ? currentStreak + 1 : 1;
  const nextLongest = Math.max(longestStreak, nextCurrent);

  return {
    currentStreak: nextCurrent,
    longestStreak: nextLongest,
    isNewDay: true,
  };
}

export interface DirectoryPerson {
  id: string;
  name: string;
  group: AgeGroup;
  homeMosqueId: string;
  currentStreak: number;
  longestStreak: number;
  lastCheckinDate: string | null;
  totalAttendanceDays: number;
  completedFortyDayChallenge?: boolean;
  honourCompletedAt?: string | null;
  parentUid?: string | null;
  isSubProfile: boolean;
  isPhoneFreeMember?: boolean;
}

export function flattenMosqueMembers(
  users: UserProfile[],
  mosqueId?: string
): DirectoryPerson[] {
  const people: DirectoryPerson[] = [];

  for (const user of users) {
    if (mosqueId && user.homeMosqueId !== mosqueId) continue;
    people.push({
      id: user.uid,
      name: user.name,
      group: user.group,
      homeMosqueId: user.homeMosqueId,
      currentStreak: user.currentStreak,
      longestStreak: user.longestStreak,
      lastCheckinDate: user.lastCheckinDate,
      totalAttendanceDays: user.totalAttendanceDays,
      completedFortyDayChallenge: user.completedFortyDayChallenge,
      honourCompletedAt: user.honourCompletedAt,
      parentUid: user.parentUid ?? null,
      isSubProfile: false,
      isPhoneFreeMember: user.isPhoneFreeMember,
    });

    for (const child of user.familyMembers ?? []) {
      people.push({
        id: child.id,
        name: child.name,
        group: child.group,
        homeMosqueId: user.homeMosqueId,
        currentStreak: child.currentStreak,
        longestStreak: child.longestStreak,
        lastCheckinDate: child.lastCheckinDate,
        totalAttendanceDays: child.totalAttendanceDays,
        completedFortyDayChallenge: child.completedFortyDayChallenge,
        honourCompletedAt: child.honourCompletedAt,
        parentUid: user.uid,
        isSubProfile: true,
        isPhoneFreeMember: true,
      });
    }
  }

  return people;
}

function timeOfDaySeconds(isoTimestamp: string): number {
  const dt = new Date(isoTimestamp);
  return dt.getHours() * 3600 + dt.getMinutes() * 60 + dt.getSeconds();
}

/**
 * Ranks members inside an age group (KIDS | YOUTH | ADULTS) with exact tie-breakers:
 * 1. Total attendance days (descending)
 * 2. Longest streak (descending)
 * 3. Earliest arrival timestamp / time-of-day (ascending — whoever arrived earlier at mosque wins)
 */
export function rankMembersByGroup(
  users: UserProfile[],
  checkins: Checkin[],
  mosqueId: string,
  group: AgeGroup,
  todayStr: string = getTodayDateStr()
): RankedMember[] {
  const members = flattenMosqueMembers(users, mosqueId).filter((m) => m.group === group);

  const memberCheckinsMap = new Map<string, Checkin[]>();
  for (const c of checkins) {
    if (c.mosqueId !== mosqueId) continue;
    const list = memberCheckinsMap.get(c.memberId) ?? [];
    list.push(c);
    memberCheckinsMap.set(c.memberId, list);
  }

  const rawList: RankedMember[] = members.map((m) => {
    const mCheckins = memberCheckinsMap.get(m.id) ?? [];
    const uniqueDates = new Set(mCheckins.map((c) => c.dateStr));
    const totalDays = Math.max(m.totalAttendanceDays, uniqueDates.size);

    const sortedByTimeDesc = [...mCheckins].sort(
      (a, b) => new Date(b.checkedInAt).getTime() - new Date(a.checkedInAt).getTime()
    );
    const todayCheckin = mCheckins.find((c) => c.dateStr === todayStr) ?? null;

    return {
      rank: 0,
      id: m.id,
      name: m.name,
      group: m.group,
      totalDays,
      currentStreak: m.currentStreak,
      longestStreak: Math.max(m.longestStreak, m.currentStreak),
      latestCheckedInAt: sortedByTimeDesc[0]?.checkedInAt ?? null,
      earliestTodayCheckedInAt: todayCheckin?.checkedInAt ?? null,
      checkedInToday: Boolean(todayCheckin),
      completedFortyDays:
        Boolean(m.completedFortyDayChallenge) ||
        m.longestStreak >= FORTY_DAY_TARGET ||
        m.currentStreak >= FORTY_DAY_TARGET,
      tieBreakerNote: null,
    };
  });

  rawList.sort((a, b) => {
    if (b.totalDays !== a.totalDays) {
      return b.totalDays - a.totalDays;
    }
    if (b.longestStreak !== a.longestStreak) {
      return b.longestStreak - a.longestStreak;
    }
    // 3rd tie-breaker: checkedInAt (earlier arrival at mosque wins)
    const aRef = a.earliestTodayCheckedInAt ?? a.latestCheckedInAt;
    const bRef = b.earliestTodayCheckedInAt ?? b.latestCheckedInAt;
    if (aRef && bRef) {
      const aSec = timeOfDaySeconds(aRef);
      const bSec = timeOfDaySeconds(bRef);
      if (aSec !== bSec) return aSec - bSec;
      return new Date(aRef).getTime() - new Date(bRef).getTime();
    }
    if (aRef) return -1;
    if (bRef) return 1;
    return a.name.localeCompare(b.name);
  });

  return rawList.map((item, idx) => {
    let tieBreakerNote: RankedMember["tieBreakerNote"] = null;
    const prev = idx > 0 ? rawList[idx - 1] : null;
    const next = idx < rawList.length - 1 ? rawList[idx + 1] : null;

    const tiedDaysWithNeighbor =
      (prev && prev.totalDays === item.totalDays) ||
      (next && next.totalDays === item.totalDays);

    if (tiedDaysWithNeighbor) {
      const tiedStreakWithNeighbor =
        (prev && prev.totalDays === item.totalDays && prev.longestStreak === item.longestStreak) ||
        (next && next.totalDays === item.totalDays && next.longestStreak === item.longestStreak);
      tieBreakerNote = tiedStreakWithNeighbor ? "EARLIER_ARRIVAL" : "LONGEST_STREAK";
    }

    return {
      ...item,
      rank: idx + 1,
      tieBreakerNote,
    };
  });
}
