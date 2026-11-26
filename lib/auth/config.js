import { getFirebaseAdminStatus } from "@/lib/firebase/admin";

export function getAuthSetupStatus() {
  const admin = getFirebaseAdminStatus();
  const missing = [];

  if (!process.env.AUTH_SECRET && !process.env.NEXTAUTH_SECRET) {
    missing.push("AUTH_SECRET");
  }
  if (!process.env.AUTH_GOOGLE_ID) missing.push("AUTH_GOOGLE_ID");
  if (!process.env.AUTH_GOOGLE_SECRET) missing.push("AUTH_GOOGLE_SECRET");
  missing.push(...admin.missing);

  return {
    ready: missing.length === 0,
    missing,
    secret: Boolean(process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET),
    google: Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET),
    firebaseAdmin: admin.configured,
  };
}
