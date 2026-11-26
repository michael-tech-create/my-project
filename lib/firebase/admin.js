import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

const ADMIN_APP_NAME = "campus-skillhub-admin";

function readPrivateKey() {
  const value = process.env.AUTH_FIREBASE_PRIVATE_KEY;
  if (!value) return "";
  return value.replace(/\\n/g, "\n");
}

export function getFirebaseAdminStatus() {
  const missing = [];
  if (!process.env.AUTH_FIREBASE_PROJECT_ID) missing.push("AUTH_FIREBASE_PROJECT_ID");
  if (!process.env.AUTH_FIREBASE_CLIENT_EMAIL) missing.push("AUTH_FIREBASE_CLIENT_EMAIL");
  if (!process.env.AUTH_FIREBASE_PRIVATE_KEY) missing.push("AUTH_FIREBASE_PRIVATE_KEY");
  return {
    configured: missing.length === 0,
    missing,
  };
}

export function getAdminApp() {
  const status = getFirebaseAdminStatus();
  if (!status.configured) return null;

  const existing = getApps().find((app) => app.name === ADMIN_APP_NAME);
  if (existing) return existing;

  try {
    return initializeApp(
      {
        credential: cert({
          projectId: process.env.AUTH_FIREBASE_PROJECT_ID,
          clientEmail: process.env.AUTH_FIREBASE_CLIENT_EMAIL,
          privateKey: readPrivateKey(),
        }),
      },
      ADMIN_APP_NAME
    );
  } catch {
    throw new Error(
      "Firebase Admin could not initialize. Check AUTH_FIREBASE_PROJECT_ID, AUTH_FIREBASE_CLIENT_EMAIL, and AUTH_FIREBASE_PRIVATE_KEY in .env.local."
    );
  }
}

export function requireAdminApp() {
  const app = getAdminApp();
  if (app) return app;

  const { missing } = getFirebaseAdminStatus();
  throw new Error(
    `Firebase Admin is not configured. Set ${missing.join(", ")} in .env.local. See .env.example.`
  );
}

export function getAdminFirestore() {
  const app = getAdminApp();
  if (!app) return null;
  return getFirestore(app);
}

export function requireAdminFirestore() {
  const firestore = getAdminFirestore();
  if (firestore) return firestore;

  const { missing } = getFirebaseAdminStatus();
  throw new Error(
    `Firebase Admin is not configured. Set ${missing.join(", ")} in .env.local. See .env.example.`
  );
}

export function getAdminStorageBucket() {
  const app = getAdminApp();
  const bucketName = process.env.AUTH_FIREBASE_STORAGE_BUCKET;
  if (!app || !bucketName) return null;
  return getStorage(app).bucket(bucketName);
}
