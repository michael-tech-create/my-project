import { getSession } from "@/lib/auth/session";
import { hasCapability } from "@/lib/auth/capabilities";
import { getAdminFirestore } from "@/lib/firebase/admin";
import { collections } from "@/lib/db/collections";
import { withUserDefaults } from "@/lib/db/defaults";

export class AuthorizationError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "AuthorizationError";
    this.status = status;
    this.code = code;
  }
}

export async function getAuthenticatedActor() {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) return null;

  let db;
  try {
    db = getAdminFirestore();
  } catch (error) {
    console.error("Firebase Admin initialization failed for an authenticated request.", error);
    throw new AuthorizationError(
      503,
      "ADMIN_UNAVAILABLE",
      "The service is unavailable because Firebase Admin could not initialize."
    );
  }
  if (!db) {
    throw new AuthorizationError(
      503,
      "ADMIN_UNAVAILABLE",
      "This feature requires Firebase Admin. Configure the values in .env.example."
    );
  }

  const userSnapshot = await db.collection(collections.users).doc(userId).get();
  const profile = withUserDefaults({
    ...(userSnapshot.exists ? userSnapshot.data() : {}),
    name: userSnapshot.data()?.name ?? session.user.name,
    email: userSnapshot.data()?.email ?? session.user.email,
    image: userSnapshot.data()?.image ?? session.user.image,
  });

  if (profile.accountStatus !== "active") {
    throw new AuthorizationError(403, "ACCOUNT_DISABLED", "This account is not active.");
  }

  return { db, id: userId, profile, session };
}

export function requireCapability(actor, capability) {
  if (!actor) {
    throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  if (!hasCapability(actor.profile, capability)) {
    throw new AuthorizationError(403, "CAPABILITY_REQUIRED", "This feature is not enabled for your account.");
  }
}

export async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    throw new AuthorizationError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }
}

export function authorizationErrorResponse(error, fallbackMessage) {
  if (error instanceof AuthorizationError) {
    return Response.json(
      { error: error.message, code: error.code },
      { status: error.status }
    );
  }

  console.error(fallbackMessage, error);
  return Response.json({ error: fallbackMessage }, { status: 500 });
}
