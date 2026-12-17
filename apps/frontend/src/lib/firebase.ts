import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { readFirebaseConfig } from "./firebaseConfig";

const firebaseConfig = readFirebaseConfig({
  VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
  VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  VITE_FIREBASE_STORAGE_BUCKET: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  VITE_FIREBASE_MESSAGING_SENDER_ID: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID,
  VITE_FIREBASE_MEASUREMENT_ID: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
});

/**
 * Firebase remains opt-in until deployment environment variables are set.
 * This module performs local SDK initialization only; it does not contact
 * Firebase Authentication or create users.
 */
export const firebaseApp = firebaseConfig
  ? (getApps().find((app) => app.name === "[DEFAULT]") ?? initializeApp(firebaseConfig))
  : null;

export const firebaseAuth = firebaseApp
  ? (getApps().some((app) => app.name === firebaseApp.name) ? getAuth(firebaseApp) : null)
  : null;

export const isFirebaseConfigured = firebaseApp !== null;

// Keep getApp imported as a defensive reference for consumers that need the
// default instance after initialization; initialization itself remains singleton.
export { getApp };
