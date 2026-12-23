import { describe, expect, it } from "vitest";
import { readFirebaseConfig, type FirebaseEnvironment } from "./firebaseConfig";

const completeEnvironment: FirebaseEnvironment = {
  VITE_FIREBASE_API_KEY: "public-web-api-key",
  VITE_FIREBASE_AUTH_DOMAIN: "taalisoftware-fde3a.firebaseapp.com",
  VITE_FIREBASE_PROJECT_ID: "taalisoftware-fde3a",
  VITE_FIREBASE_STORAGE_BUCKET: "taalisoftware-fde3a.firebasestorage.app",
  VITE_FIREBASE_MESSAGING_SENDER_ID: "319229192620",
  VITE_FIREBASE_APP_ID: "1:319229192620:web:f75e6c19edbe6468093209",
};

describe("readFirebaseConfig", () => {
  it("returns null when no Firebase variables are configured", () => {
    expect(readFirebaseConfig({})).toBeNull();
  });

  it("maps the required Firebase Web App values", () => {
    expect(readFirebaseConfig(completeEnvironment)).toEqual({
      apiKey: "public-web-api-key",
      authDomain: "taalisoftware-fde3a.firebaseapp.com",
      projectId: "taalisoftware-fde3a",
      storageBucket: "taalisoftware-fde3a.firebasestorage.app",
      messagingSenderId: "319229192620",
      appId: "1:319229192620:web:f75e6c19edbe6468093209",
    });
  });

  it("includes the optional measurement ID only when provided", () => {
    expect(readFirebaseConfig({
      ...completeEnvironment,
      VITE_FIREBASE_MEASUREMENT_ID: "G-NH0Z495ZFD",
    })?.measurementId).toBe("G-NH0Z495ZFD");
  });

  it("rejects partial configuration and identifies missing variables", () => {
    expect(() => readFirebaseConfig({
      VITE_FIREBASE_API_KEY: "public-web-api-key",
    })).toThrow("VITE_FIREBASE_PROJECT_ID");
  });
});
