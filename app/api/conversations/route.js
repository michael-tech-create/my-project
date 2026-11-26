import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { withUserDefaults } from "@/lib/db/defaults";
import { assertNoParticipantBlocks, isConversationParticipant, serializeConversation } from "@/lib/communication/server";
import { isDocumentId, safeAuthor } from "@/lib/social/validation";

function normalizeParticipants(raw, actorId, type) {
  if (!Array.isArray(raw)) return { error: "Choose conversation participants." };
  const participantIds = [...new Set([...raw, actorId])];
  const minimum = type === "group" ? 3 : 2;
  if (participantIds.length < minimum || participantIds.length > 20 || participantIds.some((id) => !isDocumentId(id))) {
    return { error: type === "group" ? "Group conversations need 3 to 20 participants." : "Direct conversations need two participants." };
  }
  return { value: participantIds.sort() };
}

export async function GET(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to view conversations.");
    const url = new URL(request.url);
    const requestedLimit = Number.parseInt(url.searchParams.get("limit") || "30", 10);
    const limit = Number.isFinite(requestedLimit) ? Math.min(50, Math.max(5, requestedLimit)) : 30;
    let query = actor.db.collection(collections.conversations)
      .where("participantIds", "array-contains", actor.id)
      .orderBy("lastMessageAt", "desc");
    const cursor = url.searchParams.get("cursor");
    if (cursor) {
      if (!isDocumentId(cursor)) throw new AuthorizationError(400, "INVALID_CURSOR", "The conversation cursor is invalid.");
      const cursorSnapshot = await actor.db.collection(collections.conversations).doc(cursor).get();
      if (!cursorSnapshot.exists || !isConversationParticipant(cursorSnapshot.data(), actor.id)) {
        throw new AuthorizationError(400, "INVALID_CURSOR", "The conversation cursor has expired.");
      }
      query = query.startAfter(cursorSnapshot);
    }
    const result = await query.limit(limit + 1).get();
    const hasMore = result.docs.length > limit;
    const docs = hasMore ? result.docs.slice(0, limit) : result.docs;
    const archivedMode = url.searchParams.get("archived") === "true";
    const conversations = docs
      .map((doc) => serializeConversation(doc.id, doc.data(), actor.id))
      .filter((item) => item.archived === archivedMode);
    return Response.json({ conversations, nextCursor: hasMore ? docs.at(-1)?.id || null : null, hasMore });
  } catch (error) {
    return authorizationErrorResponse(error, "Conversations could not be loaded.");
  }
}

export async function POST(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to start a conversation.");
    const body = await readJsonBody(request);
    const type = body.type === "group" ? "group" : "direct";
    const normalized = normalizeParticipants(body.participantIds, actor.id, type);
    if (normalized.error) throw new AuthorizationError(400, "INVALID_PARTICIPANTS", normalized.error);
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
    if (type === "group" && name.length < 2) throw new AuthorizationError(400, "INVALID_GROUP_NAME", "Group conversations need a name.");

    const profileSnapshots = await Promise.all(normalized.value.map((userId) =>
      actor.db.collection(collections.users).doc(userId).get()
    ));
    const participantProfiles = {};
    profileSnapshots.forEach((snapshot, index) => {
      if (!snapshot.exists) return;
      const profile = withUserDefaults(snapshot.data());
      if (profile.accountStatus !== "active") return;
      participantProfiles[normalized.value[index]] = safeAuthor(normalized.value[index], profile);
    });
    if (Object.keys(participantProfiles).length !== normalized.value.length) {
      throw new AuthorizationError(404, "PARTICIPANT_NOT_FOUND", "One or more participants are unavailable.");
    }
    if (type === "direct") {
      const reader = { get: (ref) => ref.get() };
      await assertNoParticipantBlocks(reader, actor.db, actor.id, normalized.value);
    }

    const conversationId = type === "direct"
      ? createHash("sha256").update(`direct:${normalized.value.join(":")}`).digest("hex")
      : actor.db.collection(collections.conversations).doc().id;
    const ref = actor.db.collection(collections.conversations).doc(conversationId);
    const result = await actor.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(ref);
      if (existing.exists) {
        if (!isConversationParticipant(existing.data(), actor.id)) {
          throw new AuthorizationError(403, "CONVERSATION_FORBIDDEN", "This conversation is not available to your account.");
        }
        return { existing: true };
      }
      const now = FieldValue.serverTimestamp();
      transaction.create(ref, {
        type,
        name: type === "group" ? name : "",
        ownerId: actor.id,
        participantIds: normalized.value,
        participantProfiles,
        lastMessage: null,
        lastMessageAt: now,
        unreadCounts: Object.fromEntries(normalized.value.map((id) => [id, 0])),
        lastReadAt: {},
        archivedBy: [],
        createdAt: now,
        updatedAt: now,
      });
      return { existing: false };
    });
    const saved = await ref.get();
    return Response.json({ conversation: serializeConversation(saved.id, saved.data(), actor.id), existing: result.existing }, { status: result.existing ? 200 : 201 });
  } catch (error) {
    return authorizationErrorResponse(error, "The conversation could not be created.");
  }
}
