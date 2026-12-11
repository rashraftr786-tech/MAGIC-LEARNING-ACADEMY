import { getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck
} from "firebase/app-check";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

const requiredConfig: Array<keyof typeof firebaseConfig> = [
  "apiKey",
  "authDomain",
  "projectId",
  "appId"
];

export const missingFirebaseConfig = requiredConfig.filter((key) => {
  const value = firebaseConfig[key];
  return typeof value !== "string" || value.trim().length === 0;
});

export const firebaseConfigured = missingFirebaseConfig.length === 0;

if (!firebaseConfigured) {
  console.error(
    "Firebase configuration is incomplete. Missing values:",
    missingFirebaseConfig
  );
}

// Reuse the default app only when its public configuration matches this build.
// A previously initialized app with different options must never be silently reused.
const existingDefaultApp = getApps().find((candidate) => candidate.name === "[DEFAULT]") ?? null;

function samePublicConfig(
  existing: typeof firebaseConfig,
  expected: typeof firebaseConfig
): boolean {
  const keys: Array<keyof typeof firebaseConfig> = [
    "apiKey",
    "authDomain",
    "projectId",
    "storageBucket",
    "messagingSenderId",
    "appId"
  ];
  return keys.every((key) => (existing[key] || "") === (expected[key] || ""));
}

export const firebaseInitializationError =
  firebaseConfigured && existingDefaultApp &&
  !samePublicConfig(existingDefaultApp.options as typeof firebaseConfig, firebaseConfig)
    ? "An existing default Firebase app has configuration values that do not match this build."
    : "";

export const app = !firebaseConfigured || firebaseInitializationError
  ? null
  : (existingDefaultApp || initializeApp(firebaseConfig));

if (firebaseInitializationError) {
  console.error(firebaseInitializationError, {
    existingProjectId: existingDefaultApp?.options.projectId || "",
    expectedProjectId: firebaseConfig.projectId || ""
  });
}

// App Check must be initialized before using Firebase services that enforce it.
// The site key is public and must be created for this web app in Google Cloud
// reCAPTCHA Enterprise / Firebase App Check.
export const recaptchaEnterpriseSiteKey =
  import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY?.trim() || "";

export let appCheck: AppCheck | null = null;
export const appCheckConfigured = Boolean(app && recaptchaEnterpriseSiteKey);

if (app && recaptchaEnterpriseSiteKey) {
  try {
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(recaptchaEnterpriseSiteKey),
      isTokenAutoRefreshEnabled: true
    });
  } catch (error) {
    console.error("Firebase App Check initialization failed:", error);
  }
} else if (app) {
  console.warn(
    "Firebase App Check is not configured. Protected callable functions will reject requests until the Enterprise site key is added."
  );
}

export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
export const functions = app
  ? getFunctions(
      app,
      import.meta.env.VITE_FUNCTIONS_REGION?.trim() || "asia-south1"
    )
  : null;

export const firebaseProjectId = firebaseConfig.projectId || null;

// These values describe the initialized app actually used by Auth and Firestore,
// rather than merely echoing the Vite environment variables.
export const actualFirebaseAppName = app?.name || null;
export const actualFirebaseProjectId = app?.options.projectId || null;
export const actualFirebaseAppId = app?.options.appId || null;
export const actualFirestoreProjectId = db?.app.options.projectId || null;
export const actualFirestoreAppName = db?.app.name || null;
