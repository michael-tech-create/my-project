import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { isConversationParticipant } from "@/lib/communication/server";
import { isDocumentId } from "@/lib/social/validation";

const REASONS = new Set(["spam", "harassment", "inappropriate", "impersonation", "other"]);

export async function POST(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to report a conversation.");
    const { conversationId } = await params;
    if (!isDocumentId(conversationId)) throw new AuthorizationError(400, "INVALID_CONVERSATION", "The conversation ID is invalid.");
    const conversation = await actor.db.collection(collections.conversations).doc(conversationId).get();
    if (!conversation.exists || !isConversationParticipant(conversation.data(), actor.id)) {
      throw new AuthorizationError(404, "CONVERSATION_NOT_FOUND", "This conversation is not available to your account.");
    }
    const body = await readJsonBody(request);
    if (!REASONS.has(body.reason)) throw new AuthorizationError(400, "INVALID_REASON", "Choose a reason for this report.");
    const reportId = createHash("sha256").update(`conversation:${actor.id}:${conversationId}`).digest("hex");
    await actor.db.collection(collections.reports).doc(reportId).set({
      reporterId: actor.id,
      targetType: "conversation",
      targetId: conversationId,
      conversationId,
      reason: body.reason,
      status: "pending",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return Response.json({ reported: true });
  } catch (error) {
    return authorizationErrorResponse(error, "The conversation could not be reported.");
  }
}
