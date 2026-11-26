import { FieldValue } from "firebase-admin/firestore";
import { collections } from "@/lib/db/collections";
import { withUserDefaults } from "@/lib/db/defaults";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";

const allowedFields = new Set([
  "username",
  "headline",
  "bio",
  "university",
  "department",
  "skills",
  "interests",
  "availability",
]);

function readString(value, field, maxLength) {
  if (typeof value !== "string") {
    throw new AuthorizationError(400, "INVALID_PROFILE", `${field} must be text.`);
  }
  const cleaned = value.trim();
  if (cleaned.length > maxLength) {
    throw new AuthorizationError(400, "INVALID_PROFILE", `${field} is too long.`);
  }
  return cleaned;
}

function readStringList(value, field, maxItems, maxLength) {
  if (!Array.isArray(value) || value.length > maxItems) {
    throw new AuthorizationError(400, "INVALID_PROFILE", `${field} must be a list of up to ${maxItems} items.`);
  }

  const cleaned = value.map((item) => readString(item, field, maxLength)).filter(Boolean);
  return [...new Set(cleaned)];
}

function calculateProfileCompletion(profile, patch) {
  const merged = { ...profile, ...patch };
  const completedFields = [
    Boolean(merged.name),
    Boolean(merged.username),
    Boolean(merged.headline),
    Boolean(merged.bio),
    Boolean(merged.university),
    merged.skills.length > 0,
  ].filter(Boolean).length;
  return Math.round((completedFields / 6) * 100);
}

function parseProfilePatch(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new AuthorizationError(400, "INVALID_PROFILE", "Send a profile object to update.");
  }

  const unknownFields = Object.keys(payload).filter((field) => !allowedFields.has(field));
  if (unknownFields.length) {
    throw new AuthorizationError(400, "INVALID_PROFILE", "One or more profile fields cannot be changed here.");
  }

  const patch = {};
  if (Object.hasOwn(payload, "username")) {
    const username = readString(payload.username, "Username", 24).toLowerCase();
    if (username && !/^[a-z0-9][a-z0-9_]{2,23}$/.test(username)) {
      throw new AuthorizationError(
        400,
        "INVALID_USERNAME",
        "Use 3–24 lowercase letters, numbers, or underscores. Start with a letter or number."
      );
    }
    patch.username = username;
  }
  if (Object.hasOwn(payload, "headline")) patch.headline = readString(payload.headline, "Headline", 100);
  if (Object.hasOwn(payload, "bio")) patch.bio = readString(payload.bio, "About", 800);
  if (Object.hasOwn(payload, "university")) patch.university = readString(payload.university, "University", 120);
  if (Object.hasOwn(payload, "department")) patch.department = readString(payload.department, "Department", 120);
  if (Object.hasOwn(payload, "skills")) patch.skills = readStringList(payload.skills, "Skills", 30, 48);
  if (Object.hasOwn(payload, "interests")) patch.interests = readStringList(payload.interests, "Interests", 20, 48);
  if (Object.hasOwn(payload, "availability")) {
    const availability = readString(payload.availability, "Availability", 20);
    if (!["available", "busy", "unavailable"].includes(availability)) {
      throw new AuthorizationError(400, "INVALID_PROFILE", "Choose a valid availability status.");
    }
    patch.availability = availability;
  }
  if (Object.keys(patch).length === 0) {
    throw new AuthorizationError(400, "INVALID_PROFILE", "There are no profile changes to save.");
  }
  return patch;
}

export async function GET() {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) {
      throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to view your profile.");
    }
    return Response.json({ profile: actor.profile });
  } catch (error) {
    return authorizationErrorResponse(error, "Your profile could not be loaded.");
  }
}

export async function PATCH(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) {
      throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to update your profile.");
    }

    const patch = parseProfilePatch(await readJsonBody(request));
    const profileCompletion = calculateProfileCompletion(actor.profile, patch);
    const userRef = actor.db.collection(collections.users).doc(actor.id);
    const usernameCollection = actor.db.collection(collections.usernames);
    const currentUsername = actor.profile.username;
    const nextUsername = Object.hasOwn(patch, "username") ? patch.username : currentUsername;
    const nextUsernameRef = nextUsername ? usernameCollection.doc(nextUsername) : null;
    const oldUsernameRef = currentUsername && currentUsername !== nextUsername
      ? usernameCollection.doc(currentUsername)
      : null;

    await actor.db.runTransaction(async (transaction) => {
      const userSnapshot = await transaction.get(userRef);
      const nextUsernameSnapshot = nextUsernameRef ? await transaction.get(nextUsernameRef) : null;
      const oldUsernameSnapshot = oldUsernameRef ? await transaction.get(oldUsernameRef) : null;

      if (
        nextUsernameSnapshot?.exists &&
        nextUsernameSnapshot.data()?.userId !== actor.id
      ) {
        throw new AuthorizationError(409, "USERNAME_TAKEN", "That username is already in use.");
      }

      if (nextUsernameRef && !nextUsernameSnapshot.exists) {
        transaction.create(nextUsernameRef, {
          userId: actor.id,
          createdAt: FieldValue.serverTimestamp(),
        });
      }
      if (oldUsernameRef && oldUsernameSnapshot?.data()?.userId === actor.id) {
        transaction.delete(oldUsernameRef);
      }

      const update = {
        ...patch,
        profileCompletion,
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (!userSnapshot.exists || !actor.profile.createdAt) {
        update.createdAt = FieldValue.serverTimestamp();
      }
      transaction.set(userRef, update, { merge: true });
    });

    return Response.json({
      profile: withUserDefaults({ ...actor.profile, ...patch, profileCompletion }),
    });
  } catch (error) {
    return authorizationErrorResponse(error, "Your profile could not be saved.");
  }
}
