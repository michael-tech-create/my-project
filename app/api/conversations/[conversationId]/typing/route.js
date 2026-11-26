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

export async function POST(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to update typing status.");
    const { conversationId } = await params;
    if (!isDocumentId(conversationId)) throw new AuthorizationError(400, "INVALID_CONVERSATION", "The conversation ID is invalid.");
    const body = await readJsonBody(request);
    const conversation = await actor.db.collection(collections.conversations).doc(conversationId).get();
    if (!conversation.exists || !isConversationParticipant(conversation.data(), actor.id)) {
      throw new AuthorizationError(404, "CONVERSATION_NOT_FOUND", "This conversation is not available to your account.");
    }
    const ref = actor.db.collection(collections.conversations).doc(conversationId)
      .collection(collections.typing).doc(actor.id);
    if (body.typing === true) await ref.set({ userId: actor.id, updatedAt: FieldValue.serverTimestamp() });
    else await ref.delete();
    return Response.json({ typing: body.typing === true });
  } catch (error) {
    return authorizationErrorResponse(error, "Typing status could not be updated.");
  }
}
