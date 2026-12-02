export type AgeGroup = "KIDS" | "YOUTH" | "ADULTS";

export type CheckinMethod = "QR" | "FAMILY" | "ATTENDANCE_LIST" | "CARD";

export type Language = "bn" | "en";

export type ThemeMode = "dark" | "light";

export interface ActiveChallenge {
  title: string;
  titleBn?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  targetDays: number; // default 40
  prizes: string[];
}

export interface Mosque {
  id: string;
  name: string;
  nameBn?: string;
  area: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
  secretKey: string;
  dailyGoal: number;
  totalCheckins: number;
  consistencyScore: number;
  windowMinutesBeforeFajr: number; // 15-20 min before Fajr Adhan
  activeChallenge: ActiveChallenge;
}

export interface FamilyMember {
  id: string;
  name: string;
  group: AgeGroup;
  currentStreak: number;
  longestStreak: number;
  lastCheckinDate: string | null;
  totalAttendanceDays: number;
  completedFortyDayChallenge?: boolean;
  honourCompletedAt?: string | null;
}

export interface UserProfile {
  uid: string;
  name: string;
  email?: string;
  role: "MEMBER" | "VOLUNTEER";
  group: AgeGroup;
  homeMosqueId: string;
  currentStreak: number;
  longestStreak: number;
  lastCheckinDate: string | null;
  totalAttendanceDays: number;
  isAwakeToday: boolean;
  awakeUpdatedDate?: string | null;
  buddyUid: string | null;
  familyMembers: FamilyMember[];
  completedFortyDayChallenge?: boolean;
  honourCompletedAt?: string | null;
  isPhoneFreeMember?: boolean; // For kids/elders checked in via volunteer list or printed QR card
  parentUid?: string | null;
}

export interface Checkin {
  id: string; // ${mosqueId}_${YYYY-MM-DD}_${memberId}
  memberId: string;
  memberName: string;
  memberGroup: AgeGroup;
  parentUid?: string | null;
  mosqueId: string;
  homeMosqueId: string;
  dateStr: string; // YYYY-MM-DD
  checkedInAt: string; // ISO timestamp
  method: CheckinMethod;
  synced: boolean;
}

export interface RankedMember {
  rank: number;
  id: string;
  name: string;
  group: AgeGroup;
  totalDays: number;
  currentStreak: number;
  longestStreak: number;
  latestCheckedInAt: string | null;
  earliestTodayCheckedInAt: string | null;
  checkedInToday: boolean;
  completedFortyDays: boolean;
  tieBreakerNote?: "LONGEST_STREAK" | "EARLIER_ARRIVAL" | null;
}
