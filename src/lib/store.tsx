"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { getTodayDateStr } from "./fajr";
import {
  clearRuntimeFirebaseConfig,
  getFirebaseClient,
  getFirebaseConfigSource,
  hasFirebaseConfig,
  isFirebaseConfigured,
  saveRuntimeFirebaseConfig,
  type FirebaseWebConfig,
} from "./firebase";
import { calculateUpdatedStreaks, FORTY_DAY_TARGET } from "./ranking";
import { createSeedData } from "./seedData";
import type {
  AgeGroup,
  Checkin,
  CheckinMethod,
  Language,
  Mosque,
  ThemeMode,
  UserProfile,
} from "./types";

const STORAGE_KEYS = {
  STATE: "raf_demo_state_v1",
  USER_ID: "raf_current_uid_v1",
  MOSQUE_ID: "raf_active_mosque_v1",
  LANG: "raf_lang_v1",
  THEME: "raf_theme_v1",
  OVERRIDE: "raf_test_window_override_v1",
};

interface DemoPersistedState {
  mosques: Mosque[];
  users: UserProfile[];
  checkins: Checkin[];
}

export interface CheckinActionResult {
  ok: boolean;
  checkedInNames: string[];
  alreadyCheckedInNames: string[];
  unlockedFortyDayNames: string[];
  error?: string;
}

interface AppContextValue {
  mode: "demo" | "firebase";
  firebaseConfigSource: "env" | "local" | "none";
  connectFirebaseRuntime: (config: FirebaseWebConfig) => void;
  disconnectFirebaseRuntime: () => Promise<void>;
  seedFirestoreStarterData: () => Promise<void>;
  ready: boolean;
  lang: Language;
  setLang: (l: Language) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  isOnline: boolean;
  pendingSyncCount: number;
  testWindowOverride: boolean;
  setTestWindowOverride: (v: boolean) => void;

  mosques: Mosque[];
  activeMosque: Mosque;
  setActiveMosqueId: (id: string) => void;
  createMosque: (input: {
    name: string;
    nameBn?: string;
    area: string;
    city: string;
    country: string;
    lat: number;
    lng: number;
    dailyGoal: number;
    windowMinutesBeforeFajr?: number;
  }) => Promise<Mosque>;

  users: UserProfile[];
  currentUser: UserProfile | null;
  switchDemoUser: (uid: string) => void;
  registerDemoUser: (input: {
    name: string;
    group: AgeGroup;
    homeMosqueId: string;
    role?: "MEMBER" | "VOLUNTEER";
  }) => UserProfile;
  signInFirebase: (email: string, pass: string) => Promise<void>;
  signUpFirebase: (input: {
    email: string;
    pass: string;
    name: string;
    group: AgeGroup;
    homeMosqueId: string;
    role?: "MEMBER" | "VOLUNTEER";
  }) => Promise<void>;
  logout: () => Promise<void>;

  checkins: Checkin[];
  todayMosqueCheckins: Checkin[];

  performCheckin: (input: {
    mosqueId: string;
    memberIds: string[];
    method: CheckinMethod;
    forceWindowOpen?: boolean;
  }) => Promise<CheckinActionResult>;

  toggleAwakeToday: () => Promise<void>;
  addFamilyMember: (name: string, group: AgeGroup) => Promise<void>;
  addPhoneFreeMember: (name: string, group: AgeGroup, mosqueId: string) => Promise<UserProfile>;
  setBuddy: (buddyUid: string | null) => Promise<void>;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialDemoState(): DemoPersistedState {
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.STATE);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoPersistedState;
        if (Array.isArray(parsed.mosques) && parsed.mosques.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore corrupted storage
    }
  }
  return createSeedData();
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<"demo" | "firebase">(
    isFirebaseConfigured ? "firebase" : "demo"
  );
  const [firebaseConfigSource, setFirebaseConfigSource] = useState<"env" | "local" | "none">(
    isFirebaseConfigured ? "env" : "none"
  );

  const [ready, setReady] = useState(false);
  const [lang, setLangState] = useState<Language>("bn");
  const [theme, setThemeState] = useState<ThemeMode>("dark");
  const [isOnline, setIsOnline] = useState(true);
  const [testWindowOverride, setTestWindowOverrideState] = useState(false);

  const [mosques, setMosques] = useState<Mosque[]>(() => createSeedData().mosques);
  const [users, setUsers] = useState<UserProfile[]>(() => createSeedData().users);
  const [checkins, setCheckins] = useState<Checkin[]>(() => createSeedData().checkins);

  const [currentUid, setCurrentUid] = useState<string | null>("user-tareq");
  const [activeMosqueId, setActiveMosqueIdState] = useState<string>("mosque-taqwa-dhaka");

  // Load client preferences, runtime Firebase config, and demo data on mount
  useEffect(() => {
    queueMicrotask(() => {
      const savedLang = localStorage.getItem(STORAGE_KEYS.LANG) as Language | null;
      if (savedLang === "bn" || savedLang === "en") setLangState(savedLang);

      const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) as ThemeMode | null;
      if (savedTheme === "dark" || savedTheme === "light") {
        setThemeState(savedTheme);
      }

      const savedOverride = localStorage.getItem(STORAGE_KEYS.OVERRIDE);
      if (savedOverride === "true") setTestWindowOverrideState(true);

      const savedMosqueId = localStorage.getItem(STORAGE_KEYS.MOSQUE_ID);
      if (savedMosqueId) setActiveMosqueIdState(savedMosqueId);

      setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);

      const source = getFirebaseConfigSource();
      setFirebaseConfigSource(source);
      const nextMode: "demo" | "firebase" = hasFirebaseConfig() ? "firebase" : "demo";
      setMode(nextMode);

      if (nextMode === "demo") {
        const demo = loadInitialDemoState();
        setMosques(demo.mosques);
        setUsers(demo.users);
        setCheckins(demo.checkins);
        const savedUid = localStorage.getItem(STORAGE_KEYS.USER_ID);
        if (savedUid && demo.users.some((u) => u.uid === savedUid)) {
          setCurrentUid(savedUid);
        } else {
          setCurrentUid(demo.users[0]?.uid ?? null);
        }
        setReady(true);
      } else {
        setCurrentUid(null);
      }
    });
  }, []);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  // Persist demo state and broadcast across open tabs (e.g. Gate Screen + Scanner)
  const persistDemoState = useCallback(
    (next: DemoPersistedState) => {
      if (mode !== "demo" || typeof window === "undefined") return;
      localStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(next));
      try {
        const channel = new BroadcastChannel("rijal-al-fajr-sync");
        channel.postMessage({ type: "STATE_UPDATED", payload: next });
        channel.close();
      } catch {
        // BroadcastChannel unsupported fallback handled by storage event
      }
    },
    [mode]
  );

  // Listen to cross-tab updates + online/offline transitions
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (mode === "demo") {
        // Auto-sync any offline-queued check-ins when connection returns
        setCheckins((prev) => {
          const hasUnsynced = prev.some((c) => !c.synced);
          if (!hasUnsynced) return prev;
          const nextCheckins = prev.map((c) => (c.synced ? c : { ...c, synced: true }));
          const raw = localStorage.getItem(STORAGE_KEYS.STATE);
          if (raw) {
            try {
              const parsed = JSON.parse(raw) as DemoPersistedState;
              persistDemoState({ ...parsed, checkins: nextCheckins });
            } catch {
              // ignore
            }
          }
          return nextCheckins;
        });
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    let channel: BroadcastChannel | null = null;
    if (mode === "demo") {
      try {
        channel = new BroadcastChannel("rijal-al-fajr-sync");
        channel.onmessage = (ev) => {
          if (ev.data?.type === "STATE_UPDATED" && ev.data.payload) {
            const p = ev.data.payload as DemoPersistedState;
            setMosques(p.mosques);
            setUsers(p.users);
            setCheckins(p.checkins);
          }
        };
      } catch {
        // ignore
      }
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.STATE && e.newValue && mode === "demo") {
        try {
          const parsed = JSON.parse(e.newValue) as DemoPersistedState;
          setMosques(parsed.mosques);
          setUsers(parsed.users);
          setCheckins(parsed.checkins);
        } catch {
          // ignore
        }
      }
      if (e.key === STORAGE_KEYS.OVERRIDE) {
        setTestWindowOverrideState(e.newValue === "true");
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("storage", handleStorage);
      channel?.close();
    };
  }, [mode, persistDemoState]);

  const seedFirestoreStarterData = useCallback(async () => {
    const client = getFirebaseClient();
    if (!client) throw new Error("Firebase is not configured");
    const { db } = client;
    const existing = await getDocs(collection(db, "mosques"));
    if (existing.empty) {
      const seed = createSeedData();
      const batch = writeBatch(db);
      for (const m of seed.mosques) {
        const { id, ...rest } = m;
        batch.set(doc(db, "mosques", id), rest);
      }
      await batch.commit();
    }
  }, []);

  // Firebase live listeners when configured
  useEffect(() => {
    if (mode !== "firebase") return;
    const client = getFirebaseClient();
    if (!client) return;

    const { auth, db } = client;
    let unsubUsers: (() => void) | null = null;
    let unsubCheckins: (() => void) | null = null;

    const cleanupPrivateListeners = () => {
      unsubUsers?.();
      unsubCheckins?.();
      unsubUsers = null;
      unsubCheckins = null;
    };

    const unsubMosques = onSnapshot(
      collection(db, "mosques"),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Mosque, "id">) }));
        if (list.length > 0) setMosques(list);
      },
      () => {
        // Fallback silently to local seeded mosques if offline/unconfigured
      }
    );

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      cleanupPrivateListeners();
      setCurrentUid(fbUser ? fbUser.uid : null);

      if (fbUser) {
        // Ensure starter mosques exist on first authenticated connection
        try {
          await seedFirestoreStarterData();
        } catch {
          // ignore if offline or rules disallow
        }

        // Ensure user profile doc exists in Firestore
        try {
          const userRef = doc(db, "users", fbUser.uid);
          const userSnap = await getDoc(userRef);
          if (!userSnap.exists()) {
            const fallbackName =
              fbUser.displayName?.trim() || fbUser.email?.split("@")[0] || "Member";
            const defaultProfile: Omit<UserProfile, "uid"> = {
              name: fallbackName,
              email: fbUser.email ?? undefined,
              role: "MEMBER",
              group: "YOUTH",
              homeMosqueId: "mosque-taqwa-dhaka",
              currentStreak: 0,
              longestStreak: 0,
              lastCheckinDate: null,
              totalAttendanceDays: 0,
              isAwakeToday: false,
              buddyUid: null,
              familyMembers: [],
            };
            await setDoc(userRef, defaultProfile);
          }
        } catch {
          // ignore if offline
        }

        unsubUsers = onSnapshot(
          collection(db, "users"),
          (snap) => {
            const list = snap.docs.map((d) => ({
              uid: d.id,
              ...(d.data() as Omit<UserProfile, "uid">),
            }));
            setUsers(list);
          },
          () => {
            // ignore permission error on sign-out transition
          }
        );

        unsubCheckins = onSnapshot(
          collection(db, "checkins"),
          (snap) => {
            const list = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<Checkin, "id" | "synced">),
              synced: !d.metadata.hasPendingWrites,
            }));
            setCheckins(list);
          },
          () => {
            // ignore permission error on sign-out transition
          }
        );
      } else {
        setUsers([]);
        setCheckins([]);
      }

      setReady(true);
    });

    return () => {
      unsubAuth();
      unsubMosques();
      cleanupPrivateListeners();
    };
  }, [mode, seedFirestoreStarterData]);

  const setLang = useCallback((l: Language) => {
    setLangState(l);
    localStorage.setItem(STORAGE_KEYS.LANG, l);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem(STORAGE_KEYS.THEME, next);
      return next;
    });
  }, []);

  const setTestWindowOverride = useCallback((v: boolean) => {
    setTestWindowOverrideState(v);
    localStorage.setItem(STORAGE_KEYS.OVERRIDE, v ? "true" : "false");
  }, []);

  const setActiveMosqueId = useCallback((id: string) => {
    setActiveMosqueIdState(id);
    localStorage.setItem(STORAGE_KEYS.MOSQUE_ID, id);
  }, []);

  const currentUser = useMemo(() => {
    if (!currentUid) return null;
    return users.find((u) => u.uid === currentUid) ?? null;
  }, [currentUid, users]);

  const activeMosque = useMemo(() => {
    return (
      mosques.find((m) => m.id === activeMosqueId) ??
      mosques.find((m) => m.id === currentUser?.homeMosqueId) ??
      mosques[0]
    );
  }, [mosques, activeMosqueId, currentUser]);

  const todayStr = getTodayDateStr();

  const todayMosqueCheckins = useMemo(() => {
    return checkins.filter((c) => c.mosqueId === activeMosque?.id && c.dateStr === todayStr);
  }, [checkins, activeMosque, todayStr]);

  const pendingSyncCount = useMemo(() => {
    return checkins.filter((c) => !c.synced).length;
  }, [checkins]);

  const switchDemoUser = useCallback((uid: string) => {
    setCurrentUid(uid);
    localStorage.setItem(STORAGE_KEYS.USER_ID, uid);
  }, []);

  const registerDemoUser = useCallback(
    (input: {
      name: string;
      group: AgeGroup;
      homeMosqueId: string;
      role?: "MEMBER" | "VOLUNTEER";
    }): UserProfile => {
      const uid = `user-${Date.now()}`;
      const newUser: UserProfile = {
        uid,
        name: input.name.trim(),
        role: input.role ?? "MEMBER",
        group: input.group,
        homeMosqueId: input.homeMosqueId,
        currentStreak: 0,
        longestStreak: 0,
        lastCheckinDate: null,
        totalAttendanceDays: 0,
        isAwakeToday: false,
        buddyUid: null,
        familyMembers: [],
      };
      const nextUsers = [...users, newUser];
      setUsers(nextUsers);
      setCurrentUid(uid);
      localStorage.setItem(STORAGE_KEYS.USER_ID, uid);
      persistDemoState({ mosques, users: nextUsers, checkins });
      return newUser;
    },
    [users, mosques, checkins, persistDemoState]
  );

  const signInFirebase = useCallback(async (email: string, pass: string) => {
    const client = getFirebaseClient();
    if (!client) throw new Error("Firebase is not configured");
    await signInWithEmailAndPassword(client.auth, email, pass);
  }, []);

  const signUpFirebase = useCallback(
    async (input: {
      email: string;
      pass: string;
      name: string;
      group: AgeGroup;
      homeMosqueId: string;
      role?: "MEMBER" | "VOLUNTEER";
    }) => {
      const client = getFirebaseClient();
      if (!client) throw new Error("Firebase is not configured");
      const cred = await createUserWithEmailAndPassword(client.auth, input.email, input.pass);
      const profile: Omit<UserProfile, "uid"> = {
        name: input.name.trim(),
        email: input.email,
        role: input.role ?? "MEMBER",
        group: input.group,
        homeMosqueId: input.homeMosqueId,
        currentStreak: 0,
        longestStreak: 0,
        lastCheckinDate: null,
        totalAttendanceDays: 0,
        isAwakeToday: false,
        buddyUid: null,
        familyMembers: [],
      };
      await setDoc(doc(client.db, "users", cred.user.uid), profile);
    },
    []
  );

  const logout = useCallback(async () => {
    if (mode === "firebase") {
      const client = getFirebaseClient();
      if (client) await signOut(client.auth);
    } else {
      setCurrentUid(null);
      localStorage.removeItem(STORAGE_KEYS.USER_ID);
    }
  }, [mode]);

  const createMosque = useCallback(
    async (input: {
      name: string;
      nameBn?: string;
      area: string;
      city: string;
      country: string;
      lat: number;
      lng: number;
      dailyGoal: number;
      windowMinutesBeforeFajr?: number;
    }): Promise<Mosque> => {
      const slug = input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const id = `mosque-${slug || "masjid"}-${Date.now().toString(36).slice(-4)}`;
      const secretKey = `${(slug || "MOSQUE").toUpperCase()}_${Math.random()
        .toString(36)
        .slice(2, 10)
        .toUpperCase()}`;
      const today = getTodayDateStr();
      const endDt = new Date();
      endDt.setDate(endDt.getDate() + 40);

      const newMosque: Mosque = {
        id,
        name: input.name.trim(),
        nameBn: input.nameBn?.trim() || input.name.trim(),
        area: input.area.trim(),
        city: input.city.trim(),
        country: input.country.trim(),
        lat: input.lat,
        lng: input.lng,
        secretKey,
        dailyGoal: input.dailyGoal || 50,
        totalCheckins: 0,
        consistencyScore: 100,
        windowMinutesBeforeFajr: input.windowMinutesBeforeFajr ?? 20,
        activeChallenge: {
          title: "40-Day Fajr Challenge",
          titleBn: "৪০ দিনের ফজর চ্যালেঞ্জ",
          startDate: today,
          endDate: getTodayDateStr(endDt),
          targetDays: FORTY_DAY_TARGET,
          prizes: ["Roll of Honour Recognition"],
        },
      };

      if (mode === "firebase") {
        const client = getFirebaseClient();
        if (client) {
          const { id: docId, ...data } = newMosque;
          await setDoc(doc(client.db, "mosques", docId), data);
        }
      } else {
        const nextMosques = [...mosques, newMosque];
        setMosques(nextMosques);
        persistDemoState({ mosques: nextMosques, users, checkins });
      }

      setActiveMosqueId(newMosque.id);
      return newMosque;
    },
    [mode, mosques, users, checkins, persistDemoState, setActiveMosqueId]
  );

  const performCheckin = useCallback(
    async (input: {
      mosqueId: string;
      memberIds: string[];
      method: CheckinMethod;
    }): Promise<CheckinActionResult> => {
      const targetMosque = mosques.find((m) => m.id === input.mosqueId);
      if (!targetMosque) {
        return {
          ok: false,
          checkedInNames: [],
          alreadyCheckedInNames: [],
          unlockedFortyDayNames: [],
          error: "Mosque not found",
        };
      }

      const dateStr = getTodayDateStr();
      const nowIso = new Date().toISOString();
      const checkedInNames: string[] = [];
      const alreadyCheckedInNames: string[] = [];
      const unlockedFortyDayNames: string[] = [];
      const newCheckins: Checkin[] = [];

      const existingIds = new Set(checkins.map((c) => c.id));

      const nextUsers = users.map((u) => {
        let updatedUser = u;
        let userChanged = false;

        if (input.memberIds.includes(u.uid)) {
          const docId = `${input.mosqueId}_${dateStr}_${u.uid}`;
          if (existingIds.has(docId)) {
            alreadyCheckedInNames.push(u.name);
          } else {
            const streaks = calculateUpdatedStreaks(
              u.currentStreak,
              u.longestStreak,
              u.lastCheckinDate,
              dateStr
            );
            const completedForty =
              Boolean(u.completedFortyDayChallenge) ||
              streaks.currentStreak >= FORTY_DAY_TARGET;

            if (completedForty && !u.completedFortyDayChallenge) {
              unlockedFortyDayNames.push(u.name);
            }

            updatedUser = {
              ...u,
              currentStreak: streaks.currentStreak,
              longestStreak: streaks.longestStreak,
              lastCheckinDate: dateStr,
              totalAttendanceDays: u.totalAttendanceDays + (streaks.isNewDay ? 1 : 0),
              isAwakeToday: true,
              awakeUpdatedDate: dateStr,
              completedFortyDayChallenge: completedForty,
              honourCompletedAt:
                completedForty && !u.honourCompletedAt ? dateStr : u.honourCompletedAt ?? null,
            };
            userChanged = true;
            checkedInNames.push(u.name);

            newCheckins.push({
              id: docId,
              memberId: u.uid,
              memberName: u.name,
              memberGroup: u.group,
              parentUid: u.parentUid ?? null,
              mosqueId: input.mosqueId,
              homeMosqueId: u.homeMosqueId,
              dateStr,
              checkedInAt: nowIso,
              method: input.method,
              synced: isOnline,
            });
          }
        }

        if (u.familyMembers?.length) {
          let famChanged = false;
          const nextFamily = u.familyMembers.map((fm) => {
            if (!input.memberIds.includes(fm.id)) return fm;
            const docId = `${input.mosqueId}_${dateStr}_${fm.id}`;
            if (existingIds.has(docId)) {
              alreadyCheckedInNames.push(fm.name);
              return fm;
            }
            const streaks = calculateUpdatedStreaks(
              fm.currentStreak,
              fm.longestStreak,
              fm.lastCheckinDate,
              dateStr
            );
            const completedForty =
              Boolean(fm.completedFortyDayChallenge) ||
              streaks.currentStreak >= FORTY_DAY_TARGET;

            if (completedForty && !fm.completedFortyDayChallenge) {
              unlockedFortyDayNames.push(fm.name);
            }

            famChanged = true;
            checkedInNames.push(fm.name);
            newCheckins.push({
              id: docId,
              memberId: fm.id,
              memberName: fm.name,
              memberGroup: fm.group,
              parentUid: u.uid,
              mosqueId: input.mosqueId,
              homeMosqueId: u.homeMosqueId,
              dateStr,
              checkedInAt: nowIso,
              method: input.method === "QR" ? "FAMILY" : input.method,
              synced: isOnline,
            });

            return {
              ...fm,
              currentStreak: streaks.currentStreak,
              longestStreak: streaks.longestStreak,
              lastCheckinDate: dateStr,
              totalAttendanceDays: fm.totalAttendanceDays + (streaks.isNewDay ? 1 : 0),
              completedFortyDayChallenge: completedForty,
              honourCompletedAt:
                completedForty && !fm.honourCompletedAt ? dateStr : fm.honourCompletedAt ?? null,
            };
          });

          if (famChanged) {
            updatedUser = { ...updatedUser, familyMembers: nextFamily };
            userChanged = true;
          }
        }

        return userChanged ? updatedUser : u;
      });

      if (newCheckins.length === 0) {
        return {
          ok: alreadyCheckedInNames.length > 0,
          checkedInNames,
          alreadyCheckedInNames,
          unlockedFortyDayNames,
        };
      }

      const nextCheckins = [...checkins, ...newCheckins];
      const nextMosques = mosques.map((m) =>
        m.id === input.mosqueId
          ? { ...m, totalCheckins: m.totalCheckins + newCheckins.length }
          : m
      );

      if (mode === "firebase") {
        const client = getFirebaseClient();
        if (client) {
          const batch = writeBatch(client.db);
          for (const c of newCheckins) {
            const { id, synced: _synced, ...rest } = c;
            void _synced;
            batch.set(doc(client.db, "checkins", id), rest);
          }
          for (const u of nextUsers) {
            const orig = users.find((x) => x.uid === u.uid);
            if (orig !== u) {
              const { uid, ...rest } = u;
              batch.set(doc(client.db, "users", uid), rest, { merge: true });
            }
          }
          const updatedMosque = nextMosques.find((m) => m.id === input.mosqueId);
          if (updatedMosque) {
            const { id: mosqueDocId, ...mosqueRest } = updatedMosque;
            batch.set(doc(client.db, "mosques", mosqueDocId), mosqueRest, { merge: true });
          }
          await batch.commit();
        }
      } else {
        setUsers(nextUsers);
        setCheckins(nextCheckins);
        setMosques(nextMosques);
        persistDemoState({
          mosques: nextMosques,
          users: nextUsers,
          checkins: nextCheckins,
        });
      }

      return {
        ok: true,
        checkedInNames,
        alreadyCheckedInNames,
        unlockedFortyDayNames,
      };
    },
    [mosques, users, checkins, isOnline, mode, persistDemoState]
  );

  const toggleAwakeToday = useCallback(async () => {
    if (!currentUser) return;
    const today = getTodayDateStr();
    const nextAwake = !(currentUser.isAwakeToday && currentUser.awakeUpdatedDate === today);

    const nextUsers = users.map((u) =>
      u.uid === currentUser.uid
        ? { ...u, isAwakeToday: nextAwake, awakeUpdatedDate: today }
        : u
    );

    if (mode === "firebase") {
      const client = getFirebaseClient();
      if (client) {
        await updateDoc(doc(client.db, "users", currentUser.uid), {
          isAwakeToday: nextAwake,
          awakeUpdatedDate: today,
        });
      }
    } else {
      setUsers(nextUsers);
      persistDemoState({ mosques, users: nextUsers, checkins });
    }
  }, [currentUser, users, mosques, checkins, mode, persistDemoState]);

  const addFamilyMember = useCallback(
    async (name: string, group: AgeGroup) => {
      if (!currentUser || !name.trim()) return;
      const newMember = {
        id: `fam-${Date.now().toString(36)}`,
        name: name.trim(),
        group,
        currentStreak: 0,
        longestStreak: 0,
        lastCheckinDate: null,
        totalAttendanceDays: 0,
      };
      const nextFamily = [...(currentUser.familyMembers ?? []), newMember];
      const nextUsers = users.map((u) =>
        u.uid === currentUser.uid ? { ...u, familyMembers: nextFamily } : u
      );

      if (mode === "firebase") {
        const client = getFirebaseClient();
        if (client) {
          await updateDoc(doc(client.db, "users", currentUser.uid), {
            familyMembers: nextFamily,
          });
        }
      } else {
        setUsers(nextUsers);
        persistDemoState({ mosques, users: nextUsers, checkins });
      }
    },
    [currentUser, users, mosques, checkins, mode, persistDemoState]
  );

  const addPhoneFreeMember = useCallback(
    async (name: string, group: AgeGroup, mosqueId: string): Promise<UserProfile> => {
      const uid = `member-${Date.now().toString(36)}`;
      const newMember: UserProfile = {
        uid,
        name: name.trim(),
        role: "MEMBER",
        group,
        homeMosqueId: mosqueId,
        currentStreak: 0,
        longestStreak: 0,
        lastCheckinDate: null,
        totalAttendanceDays: 0,
        isAwakeToday: false,
        buddyUid: null,
        familyMembers: [],
        isPhoneFreeMember: true,
      };
      const nextUsers = [...users, newMember];
      if (mode === "firebase") {
        const client = getFirebaseClient();
        if (client) {
          const { uid: docId, ...rest } = newMember;
          await setDoc(doc(client.db, "users", docId), rest);
        }
      } else {
        setUsers(nextUsers);
        persistDemoState({ mosques, users: nextUsers, checkins });
      }
      return newMember;
    },
    [users, mosques, checkins, mode, persistDemoState]
  );

  const setBuddy = useCallback(
    async (buddyUid: string | null) => {
      if (!currentUser) return;
      const nextUsers = users.map((u) =>
        u.uid === currentUser.uid ? { ...u, buddyUid } : u
      );
      if (mode === "firebase") {
        const client = getFirebaseClient();
        if (client) {
          await updateDoc(doc(client.db, "users", currentUser.uid), { buddyUid });
        }
      } else {
        setUsers(nextUsers);
        persistDemoState({ mosques, users: nextUsers, checkins });
      }
    },
    [currentUser, users, mosques, checkins, mode, persistDemoState]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedData();
    setMosques(fresh.mosques);
    setUsers(fresh.users);
    setCheckins(fresh.checkins);
    setCurrentUid(fresh.users[0]?.uid ?? null);
    setActiveMosqueIdState(fresh.mosques[0].id);
    localStorage.setItem(STORAGE_KEYS.USER_ID, fresh.users[0]?.uid ?? "");
    localStorage.setItem(STORAGE_KEYS.MOSQUE_ID, fresh.mosques[0].id);
    persistDemoState(fresh);
  }, [persistDemoState]);

  const connectFirebaseRuntime = useCallback((config: FirebaseWebConfig) => {
    saveRuntimeFirebaseConfig(config);
    setFirebaseConfigSource(getFirebaseConfigSource());
    setCurrentUid(null);
    setMode("firebase");
  }, []);

  const disconnectFirebaseRuntime = useCallback(async () => {
    const client = getFirebaseClient();
    if (client) {
      try {
        await signOut(client.auth);
      } catch {
        // ignore signOut errors
      }
    }
    clearRuntimeFirebaseConfig();
    const source = getFirebaseConfigSource();
    setFirebaseConfigSource(source);
    if (source === "none") {
      setMode("demo");
      const demo = loadInitialDemoState();
      setMosques(demo.mosques);
      setUsers(demo.users);
      setCheckins(demo.checkins);
      const savedUid = localStorage.getItem(STORAGE_KEYS.USER_ID);
      setCurrentUid(
        savedUid && demo.users.some((u) => u.uid === savedUid)
          ? savedUid
          : demo.users[0]?.uid ?? null
      );
    }
  }, []);

  const value: AppContextValue = {
    mode,
    firebaseConfigSource,
    connectFirebaseRuntime,
    disconnectFirebaseRuntime,
    seedFirestoreStarterData,
    ready,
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
    createMosque,
    users,
    currentUser,
    switchDemoUser,
    registerDemoUser,
    signInFirebase,
    signUpFirebase,
    logout,
    checkins,
    todayMosqueCheckins,
    performCheckin,
    toggleAwakeToday,
    addFamilyMember,
    addPhoneFreeMember,
    setBuddy,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
