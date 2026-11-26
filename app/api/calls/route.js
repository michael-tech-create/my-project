import { randomUUID } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { getLiveKitSetupStatus } from "@/lib/calls/livekit";
import { createNotification } from "@/lib/notifications/server";
import { assertNoParticipantBlocks, isConversationParticipant } from "@/lib/communication/server";
import { isDocumentId } from "@/lib/social/validation";

export async function POST(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to start a call.");
    const setup = getLiveKitSetupStatus();
    if (!setup.ready) throw new AuthorizationError(503, "LIVEKIT_UNAVAILABLE", `Calling is not configured. Set ${setup.missing.join(", ")} in .env.local.`);
    const body = await readJsonBody(request);
    if (!isDocumentId(body.conversationId)) throw new AuthorizationError(400, "INVALID_CONVERSATION", "Choose a conversation to call.");
    const kind = body.kind === "video" ? "video" : body.kind === "audio" ? "audio" : "";
    if (!kind) throw new AuthorizationError(400, "INVALID_CALL", "Choose voice or video calling.");
    const conversationSnapshot = await actor.db.collection(collections.conversations).doc(body.conversationId).get();
    if (!conversationSnapshot.exists || !isConversationParticipant(conversationSnapshot.data(), actor.id)) {
      throw new AuthorizationError(404, "CONVERSATION_NOT_FOUND", "This conversation is not available to your account.");
    }
    const conversation = conversationSnapshot.data();
    if ((conversation.participantIds || []).length < 2) throw new AuthorizationError(400, "NO_CALL_PARTICIPANTS", "This conversation has no other participants.");
    const reader = { get: (ref) => ref.get() };
    await assertNoParticipantBlocks(reader, actor.db, actor.id, conversation.participantIds || []);

    const callId = randomUUID();
    const ref = actor.db.collection(collections.calls).doc(callId);
    const data = {
      conversationId: body.conversationId,
      roomName: `skillhub-${randomUUID()}`,
      kind,
      initiatorId: actor.id,
      participantIds: conversation.participantIds,
      participantProfiles: conversation.participantProfiles || {},
      acceptedBy: [actor.id],
      rejectedBy: [],
      status: "ringing",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + 90 * 1000),
    };
    await ref.create(data);
    await Promise.all(data.participantIds.filter((id) => id !== actor.id).map((recipientId) =>
      createNotification(actor.db, recipientId, "incoming_call", `${actor.profile.name || "A member"} is calling you.`, `/messages?conversation=${encodeURIComponent(body.conversationId)}&call=${encodeURIComponent(callId)}`)
    ));
    return Response.json({ call: { id: callId, conversationId: body.conversationId, kind, status: data.status } }, { status: 201 });
  } catch (error) {
    return authorizationErrorResponse(error, "The call could not be started.");
  }
}
