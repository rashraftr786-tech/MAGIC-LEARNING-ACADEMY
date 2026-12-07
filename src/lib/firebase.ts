File: "src/lib/firebase.ts"

import {
  initializeApp,
  getApps,
  getApp
} from "firebase/app";

import {
  getAuth
} from "firebase/auth";

import {
  getFirestore
} from "firebase/firestore";

import {
  getFunctions
} from "firebase/functions";

import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck
} from "firebase/app-check";


// ==========================================
// 1. FIREBASE CONFIGURATION
// ==========================================

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};


// ==========================================
// 2. CONFIGURATION VALIDATION
// ==========================================

const requiredConfig = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_APP_ID"
];

const missingConfig = requiredConfig.filter(
  (key) => {
    const value = import.meta.env[key];
    return !value || !String(value).trim();
  }
);

export const firebaseConfigured =
  missingConfig.length === 0;

if (!firebaseConfigured) {
  console.error(
    "Firebase configuration is incomplete.",
    "Missing variables:",
    missingConfig
  );
}


// ==========================================
// 3. INITIALIZE FIREBASE APPLICATION
// ==========================================

export const app = firebaseConfigured
  ? (
      getApps().some(
        (existingApp) => existingApp.name === "[DEFAULT]"
      )
        ? getApp()
        : initializeApp(firebaseConfig)
    )
  : null;


// ==========================================
// 4. FIREBASE APP CHECK
// reCAPTCHA ENTERPRISE
// ==========================================

const recaptchaEnterpriseSiteKey =
  import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY;

export let appCheck: AppCheck | null = null;

if (app && recaptchaEnterpriseSiteKey) {
  try {
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(
        recaptchaEnterpriseSiteKey
      ),

      isTokenAutoRefreshEnabled: true
    });

    console.info(
      "Firebase App Check initialized successfully."
    );

  } catch (error) {
    console.error(
      "Firebase App Check initialization failed:",
      error
    );
  }

} else if (app) {
  console.warn(
    "Firebase App Check is not initialized. " +
    "Configure VITE_RECAPTCHA_ENTERPRISE_SITE_KEY."
  );
}


// ==========================================
// 5. FIREBASE AUTHENTICATION
// ==========================================

export const auth = app
  ? getAuth(app)
  : null;


// ==========================================
// 6. FIRESTORE DATABASE
// ==========================================

export const db = app
  ? getFirestore(app)
  : null;


// ==========================================
// 7. CLOUD FUNCTIONS
// ==========================================

export const functions = app
  ? getFunctions(
      app,
      import.meta.env.VITE_FUNCTIONS_REGION ||
      "asia-south1"
    )
  : null;


// ==========================================
// 8. EXPORT FIREBASE PROJECT INFORMATION
// ==========================================

export const firebaseProjectId =
  firebaseConfig.projectId || null;
