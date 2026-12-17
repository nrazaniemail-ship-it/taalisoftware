export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

export type FirebaseEnvironment = Record<string, string | undefined>;

const requiredKeys = [
  "VITE_FIREBASE_API_KEY",
  "VITE_FIREBASE_AUTH_DOMAIN",
  "VITE_FIREBASE_PROJECT_ID",
  "VITE_FIREBASE_STORAGE_BUCKET",
  "VITE_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_FIREBASE_APP_ID",
] as const;

/**
 * Returns null when Firebase is not configured at all, and rejects partial
 * configuration so an accidental deployment cannot silently use bad values.
 */
export function readFirebaseConfig(env: FirebaseEnvironment): FirebaseWebConfig | null {
  const configuredKeys = requiredKeys.filter((key) => env[key]?.trim());
  if (configuredKeys.length === 0) return null;

  const missingKeys = requiredKeys.filter((key) => !env[key]?.trim());
  if (missingKeys.length > 0) {
    throw new Error(`Incomplete Firebase configuration. Missing: ${missingKeys.join(", ")}`);
  }

  return {
    apiKey: env.VITE_FIREBASE_API_KEY!.trim(),
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN!.trim(),
    projectId: env.VITE_FIREBASE_PROJECT_ID!.trim(),
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET!.trim(),
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID!.trim(),
    appId: env.VITE_FIREBASE_APP_ID!.trim(),
    ...(env.VITE_FIREBASE_MEASUREMENT_ID?.trim()
      ? { measurementId: env.VITE_FIREBASE_MEASUREMENT_ID.trim() }
      : {}),
  };
}
