import { deleteApp, getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain?: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  databaseId?: string;
}

export const FIREBASE_RUNTIME_STORAGE_KEY = "raf_firebase_config_v1";

const envFirebaseConfig: FirebaseWebConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
  databaseId: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID ?? "",
};

function isValidConfig(cfg: Partial<FirebaseWebConfig> | null | undefined): cfg is FirebaseWebConfig {
  return Boolean(cfg?.apiKey?.trim() && cfg?.projectId?.trim() && cfg?.appId?.trim());
}

export const isFirebaseConfigured = isValidConfig(envFirebaseConfig);

export function getRuntimeFirebaseConfig(): FirebaseWebConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(FIREBASE_RUNTIME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseWebConfig>;
    return isValidConfig(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function getFirebaseConfigSource(): "env" | "local" | "none" {
  if (isValidConfig(envFirebaseConfig)) return "env";
  if (getRuntimeFirebaseConfig()) return "local";
  return "none";
}

export function getActiveFirebaseConfig(): FirebaseWebConfig | null {
  if (isValidConfig(envFirebaseConfig)) return envFirebaseConfig;
  return getRuntimeFirebaseConfig();
}

export function hasFirebaseConfig(): boolean {
  return Boolean(getActiveFirebaseConfig());
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let cachedConfigKey: string | null = null;

export function saveRuntimeFirebaseConfig(config: FirebaseWebConfig): void {
  if (typeof window === "undefined") return;
  const cleaned: FirebaseWebConfig = {
    apiKey: config.apiKey.trim(),
    authDomain: config.authDomain?.trim() || `${config.projectId.trim()}.firebaseapp.com`,
    projectId: config.projectId.trim(),
    storageBucket: config.storageBucket?.trim() || `${config.projectId.trim()}.firebasestorage.app`,
    messagingSenderId: config.messagingSenderId?.trim() || "",
    appId: config.appId.trim(),
  };
  localStorage.setItem(FIREBASE_RUNTIME_STORAGE_KEY, JSON.stringify(cleaned));
  resetCachedFirebaseClient();
}

export function clearRuntimeFirebaseConfig(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(FIREBASE_RUNTIME_STORAGE_KEY);
  resetCachedFirebaseClient();
}

export function resetCachedFirebaseClient(): void {
  if (cachedApp) {
    try {
      void deleteApp(cachedApp);
    } catch {
      // ignore cleanup errors
    }
  }
  cachedApp = null;
  cachedAuth = null;
  cachedDb = null;
  cachedConfigKey = null;
}

export function getFirebaseClient(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
} | null {
  if (typeof window === "undefined") {
    return null;
  }

  const activeConfig = getActiveFirebaseConfig();
  if (!activeConfig) {
    return null;
  }

  const nextKey = `${activeConfig.projectId}:${activeConfig.appId}:${activeConfig.apiKey}`;
  if (cachedConfigKey && cachedConfigKey !== nextKey) {
    resetCachedFirebaseClient();
  }

  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(activeConfig);
    cachedConfigKey = nextKey;
  }

  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }

  if (!cachedDb) {
    const dbId = activeConfig.databaseId?.trim();
    const customDbId = dbId && dbId !== "(default)" ? dbId : undefined;
    try {
      cachedDb = initializeFirestore(
        cachedApp,
        {
          localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
          }),
        },
        customDbId
      );
    } catch {
      cachedDb = customDbId ? getFirestore(cachedApp, customDbId) : getFirestore(cachedApp);
    }
  }

  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}
