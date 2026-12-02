"use client";

import React, { useState } from "react";
import {
  Building2,
  Database,
  LocateFixed,
  LogOut,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { getT } from "@/lib/i18n";
import { useApp } from "@/lib/store";
import type { AgeGroup } from "@/lib/types";

export default function SettingsPage() {
  const {
    mode,
    firebaseConfigSource,
    connectFirebaseRuntime,
    disconnectFirebaseRuntime,
    seedFirestoreStarterData,
    lang,
    setLang,
    theme,
    toggleTheme,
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
    resetDemoData,
  } = useApp();

  const t = getT(lang);

  // New mosque form
  const [showMosqueForm, setShowMosqueForm] = useState(false);
  const [mName, setMName] = useState("");
  const [mArea, setMArea] = useState("");
  const [mCity, setMCity] = useState("Dhaka");
  const [mLat, setMLat] = useState("23.7500");
  const [mLng, setMLng] = useState("90.3800");
  const [mGoal, setMGoal] = useState("60");

  // New user / Firebase Auth form
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [authGroup, setAuthGroup] = useState<AgeGroup>("YOUTH");
  const [authRole, setAuthRole] = useState<"MEMBER" | "VOLUNTEER">("MEMBER");
  const [authMode, setAuthMode] = useState<"SIGNIN" | "SIGNUP">("SIGNIN");
  const [authMsg, setAuthMsg] = useState<string | null>(null);

  // Runtime Firebase backend connection form
  const [showFbSetup, setShowFbSetup] = useState(false);
  const [fbApiKey, setFbApiKey] = useState("");
  const [fbAuthDomain, setFbAuthDomain] = useState("");
  const [fbProjectId, setFbProjectId] = useState("");
  const [fbAppId, setFbAppId] = useState("");
  const [fbStatusMsg, setFbStatusMsg] = useState<string | null>(null);

  const handleUseGPS = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setMLat(pos.coords.latitude.toFixed(4));
      setMLng(pos.coords.longitude.toFixed(4));
    });
  };

  const handleCreateMosque = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mName.trim()) return;
    await createMosque({
      name: mName,
      area: mArea || "Central",
      city: mCity || "Dhaka",
      country: "Bangladesh",
      lat: Number.parseFloat(mLat) || 23.7465,
      lng: Number.parseFloat(mLng) || 90.376,
      dailyGoal: Number.parseInt(mGoal, 10) || 50,
    });
    setMName("");
    setMArea("");
    setShowMosqueForm(false);
  };

  const handleDemoRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authName.trim() || !activeMosque) return;
    registerDemoUser({
      name: authName,
      group: authGroup,
      homeMosqueId: activeMosque.id,
      role: "MEMBER",
    });
    setAuthName("");
  };

  const handleFirebaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg(null);
    try {
      if (authMode === "SIGNIN") {
        await signInFirebase(authEmail, authPass);
      } else {
        await signUpFirebase({
          email: authEmail,
          pass: authPass,
          name: authName || authEmail.split("@")[0],
          group: authGroup,
          homeMosqueId: activeMosque?.id ?? "mosque-taqwa-dhaka",
          role: authRole,
        });
      }
    } catch (err) {
      setAuthMsg(err instanceof Error ? err.message : "Authentication failed");
    }
  };

  const handleConnectFirebase = (e: React.FormEvent) => {
    e.preventDefault();
    setFbStatusMsg(null);
    if (!fbApiKey.trim() || !fbProjectId.trim() || !fbAppId.trim()) {
      setFbStatusMsg(
        lang === "bn"
          ? "API Key, Project ID এবং App ID অবশ্যই দিতে হবে।"
          : "API Key, Project ID, and App ID are required."
      );
      return;
    }
    connectFirebaseRuntime({
      apiKey: fbApiKey,
      authDomain: fbAuthDomain,
      projectId: fbProjectId,
      appId: fbAppId,
    });
    setShowFbSetup(false);
    setFbStatusMsg(
      lang === "bn"
        ? "Firebase ব্যাকএন্ড সংযুক্ত হয়েছে! এখন নিচ থেকে Sign In বা Sign Up করুন।"
        : "Firebase backend connected! Sign in or create an account below."
    );
  };

  const handleSeedFirestore = async () => {
    setFbStatusMsg(null);
    try {
      await seedFirestoreStarterData();
      setFbStatusMsg(
        lang === "bn"
          ? "Firestore-এ মসজিদের প্রাথমিক ডাটা সংযুক্ত হয়েছে।"
          : "Starter mosques synced to Firestore."
      );
    } catch (err) {
      setFbStatusMsg(err instanceof Error ? err.message : "Failed to seed Firestore");
    }
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <h1 className="text-xl font-bold">{t("navSettings")}</h1>

      {/* Mode & Controls */}
      <section className="rounded-2xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Database className="w-4 h-4 text-emerald-500" />
            {mode === "firebase" ? t("firebaseModeBadge") : t("demoModeBadge")}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">
              {mode === "demo"
                ? lang === "bn"
                  ? ".env.local বা নিচের ফর্ম থেকে Firebase সংযুক্ত করুন"
                  : "Connect Firebase via .env.local or runtime config"
                : firebaseConfigSource === "env"
                  ? "Firestore active (.env)"
                  : "Firestore active (Runtime Config)"}
            </span>
            {mode === "demo" ? (
              <button
                type="button"
                onClick={() => setShowFbSetup(!showFbSetup)}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
              >
                {lang === "bn" ? "Firebase যুক্ত করুন" : "Connect Firebase"}
              </button>
            ) : (
              <>
                {currentUser && (
                  <button
                    type="button"
                    onClick={handleSeedFirestore}
                    className="px-2.5 py-1 rounded-lg border border-emerald-500/40 text-emerald-500 text-xs font-semibold"
                  >
                    {lang === "bn" ? "স্টার্টার মসজিদ সিড করুন" : "Seed Starter Mosques"}
                  </button>
                )}
                {firebaseConfigSource === "local" && (
                  <button
                    type="button"
                    onClick={disconnectFirebaseRuntime}
                    className="px-2.5 py-1 rounded-lg border border-rose-500/40 text-rose-500 text-xs font-semibold"
                  >
                    {lang === "bn" ? "ডিসকানেক্ট" : "Disconnect"}
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {fbStatusMsg && (
          <div className="text-xs px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300">
            {fbStatusMsg}
          </div>
        )}

        {showFbSetup && mode === "demo" && (
          <form
            onSubmit={handleConnectFirebase}
            className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5"
          >
            <div className="text-xs font-bold">
              {lang === "bn"
                ? "Firebase Web App কনফিগ দিন (Static বিল্ডেও কাজ করবে)"
                : "Enter Firebase Web App Config (works in static build)"}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={fbApiKey}
                onChange={(e) => setFbApiKey(e.target.value)}
                placeholder="NEXT_PUBLIC_FIREBASE_API_KEY"
                className="text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
              />
              <input
                type="text"
                required
                value={fbProjectId}
                onChange={(e) => setFbProjectId(e.target.value)}
                placeholder="NEXT_PUBLIC_FIREBASE_PROJECT_ID"
                className="text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
              />
              <input
                type="text"
                required
                value={fbAppId}
                onChange={(e) => setFbAppId(e.target.value)}
                placeholder="NEXT_PUBLIC_FIREBASE_APP_ID"
                className="text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
              />
              <input
                type="text"
                value={fbAuthDomain}
                onChange={(e) => setFbAuthDomain(e.target.value)}
                placeholder="Auth Domain (optional)"
                className="text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
              >
                {lang === "bn" ? "সেভ ও কানেক্ট করুন" : "Save & Connect"}
              </button>
              <button
                type="button"
                onClick={() => setShowFbSetup(false)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                {lang === "bn" ? "বাতিল" : "Cancel"}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setTestWindowOverride(!testWindowOverride)}
            className={`p-3 rounded-xl border text-left transition ${
              testWindowOverride
                ? "border-amber-500 bg-amber-500/10"
                : "border-slate-200 dark:border-slate-700"
            }`}
          >
            <div className="text-xs font-bold">
              {testWindowOverride ? t("testOverrideOn") : t("testOverrideOff")}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{t("testOverrideDesc")}</div>
          </button>

          <button
            type="button"
            onClick={() => setLang(lang === "bn" ? "en" : "bn")}
            className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-left"
          >
            <div className="text-xs font-bold">
              {lang === "bn" ? "ভাষা: বাংলা" : "Language: English"}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {lang === "bn" ? "English-এ পরিবর্তন করতে ট্যাপ করুন" : "Tap to switch to বাংলা"}
            </div>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-left"
          >
            <div className="text-xs font-bold">
              {theme === "dark" ? "Theme: Dark" : "Theme: Light"}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {lang === "bn" ? "ডার্ক/লাইট মোড পরিবর্তন" : "Toggle Dark / Light mode"}
            </div>
          </button>
        </div>
      </section>

      {/* Mosque Selection & Creation */}
      <section className="rounded-2xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-500" />
            {t("selectMosque")}
          </h2>
          <button
            type="button"
            onClick={() => setShowMosqueForm(!showMosqueForm)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            {t("createMosque")}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {mosques.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMosqueId(m.id)}
              className={`p-3 rounded-xl border text-left transition ${
                activeMosque?.id === m.id
                  ? "border-emerald-500 bg-emerald-500/10"
                  : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
              }`}
            >
              <div className="font-bold text-sm">
                {lang === "bn" ? m.nameBn || m.name : m.name}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {m.area}, {m.city} • {m.lat.toFixed(2)}, {m.lng.toFixed(2)}
              </div>
            </button>
          ))}
        </div>

        {showMosqueForm && (
          <form
            onSubmit={handleCreateMosque}
            className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                placeholder="Mosque Name"
                className="text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <input
                type="text"
                value={mArea}
                onChange={(e) => setMArea(e.target.value)}
                placeholder="Area (e.g. Uttara)"
                className="text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <input
                type="text"
                value={mCity}
                onChange={(e) => setMCity(e.target.value)}
                placeholder="City"
                className="text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <input
                type="number"
                value={mGoal}
                onChange={(e) => setMGoal(e.target.value)}
                placeholder="Daily Goal"
                className="text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <input
                type="text"
                value={mLat}
                onChange={(e) => setMLat(e.target.value)}
                placeholder="Latitude"
                className="text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
              />
              <input
                type="text"
                value={mLng}
                onChange={(e) => setMLng(e.target.value)}
                placeholder="Longitude"
                className="text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleUseGPS}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                <LocateFixed className="w-3.5 h-3.5 text-sky-500" />
                GPS
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
              >
                {t("createMosque")}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Account / Auth Section */}
      <section className="rounded-2xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-500" />
            {t("switchAccount")}
          </h2>
          {currentUser && (
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1 text-xs text-rose-500 font-semibold"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>
          )}
        </div>

        {mode === "demo" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {users
                .filter((u) => !u.isPhoneFreeMember)
                .map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => switchDemoUser(u.uid)}
                    className={`p-3 rounded-xl border text-left transition ${
                      currentUser?.uid === u.uid
                        ? "border-emerald-500 bg-emerald-500/10"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <div className="font-bold text-sm flex items-center justify-between">
                      <span>{u.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700">
                        {u.role}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {u.group} • 🔥 {u.currentStreak} {t("daysUnit")}
                    </div>
                  </button>
                ))}
            </div>

            <form
              onSubmit={handleDemoRegister}
              className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap gap-2"
            >
              <input
                type="text"
                required
                value={authName}
                onChange={(e) => setAuthName(e.target.value)}
                placeholder={lang === "bn" ? "নতুন অ্যাকাউন্টের নাম" : "Create new demo member"}
                className="flex-1 min-w-[160px] text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              />
              <select
                value={authGroup}
                onChange={(e) => setAuthGroup(e.target.value as AgeGroup)}
                className="text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              >
                <option value="KIDS">KIDS</option>
                <option value="YOUTH">YOUTH</option>
                <option value="ADULTS">ADULTS</option>
              </select>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
              >
                {lang === "bn" ? "সাইন আপ" : "Register"}
              </button>
            </form>

            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-rose-500 font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {lang === "bn" ? "ডেমো ডাটা রিসেট করুন" : "Reset Demo Data"}
            </button>
          </div>
        ) : (
          <form onSubmit={handleFirebaseSubmit} className="space-y-3">
            <div className="flex gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => setAuthMode("SIGNIN")}
                className={`px-3 py-1 rounded-lg ${
                  authMode === "SIGNIN" ? "bg-emerald-600 text-white" : "bg-slate-800 text-slate-300"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("SIGNUP")}
                className={`px-3 py-1 rounded-lg ${
                  authMode === "SIGNUP" ? "bg-emerald-600 text-white" : "bg-slate-800 text-slate-300"
                }`}
              >
                Sign Up
              </button>
            </div>
            {authMode === "SIGNUP" && (
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Full Name"
                  className="flex-1 min-w-[160px] text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
                />
                <select
                  value={authGroup}
                  onChange={(e) => setAuthGroup(e.target.value as AgeGroup)}
                  className="text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                >
                  <option value="KIDS">KIDS</option>
                  <option value="YOUTH">YOUTH</option>
                  <option value="ADULTS">ADULTS</option>
                </select>
                <select
                  value={authRole}
                  onChange={(e) => setAuthRole(e.target.value as "MEMBER" | "VOLUNTEER")}
                  className="text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                >
                  <option value="MEMBER">MEMBER</option>
                  <option value="VOLUNTEER">VOLUNTEER</option>
                </select>
              </div>
            )}
            <input
              type="email"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              placeholder="Email"
              className="w-full text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <input
              type="password"
              required
              value={authPass}
              onChange={(e) => setAuthPass(e.target.value)}
              placeholder="Password"
              className="w-full text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            {authMsg && <div className="text-xs text-rose-500">{authMsg}</div>}
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
            >
              <ShieldCheck className="w-4 h-4" />
              {authMode === "SIGNIN" ? "Sign In" : "Create Account"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
