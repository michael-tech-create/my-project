import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { isConversationParticipant, serializeConversation } from "@/lib/communication/server";
import { isDocumentId } from "@/lib/social/validation";

export async function PATCH(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to update a conversation.");
    const { conversationId } = await params;
    if (!isDocumentId(conversationId)) throw new AuthorizationError(400, "INVALID_CONVERSATION", "The conversation ID is invalid.");
    const body = await readJsonBody(request);
    if (!["read", "archive", "unarchive"].includes(body.action)) {
      throw new AuthorizationError(400, "INVALID_ACTION", "Choose read, archive, or unarchive.");
    }
    const ref = actor.db.collection(collections.conversations).doc(conversationId);
    await actor.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists || !isConversationParticipant(snapshot.data(), actor.id)) {
        throw new AuthorizationError(404, "CONVERSATION_NOT_FOUND", "This conversation is not available to your account.");
      }
      const data = snapshot.data();
      if (body.action === "read") {
        const unreadCounts = { ...(data.unreadCounts || {}), [actor.id]: 0 };
        const lastReadAt = { ...(data.lastReadAt || {}), [actor.id]: FieldValue.serverTimestamp() };
        transaction.update(ref, { unreadCounts, lastReadAt, updatedAt: FieldValue.serverTimestamp() });
      } else {
        const archivedBy = new Set(Array.isArray(data.archivedBy) ? data.archivedBy : []);
        if (body.action === "archive") archivedBy.add(actor.id);
        else archivedBy.delete(actor.id);
        transaction.update(ref, { archivedBy: [...archivedBy], updatedAt: FieldValue.serverTimestamp() });
      }
    });
    if (body.action === "read") {
      const messagesRef = ref.collection(collections.messages);
      const recentMessages = await messagesRef.orderBy("createdAt", "desc").limit(100).get();
      if (recentMessages.size) {
        const batch = actor.db.batch();
        let pendingUpdates = 0;
        recentMessages.docs.forEach((message) => {
          if ((message.data().readBy || []).includes(actor.id)) return;
          batch.update(message.ref, { readBy: FieldValue.arrayUnion(actor.id) });
          pendingUpdates += 1;
        });
        if (pendingUpdates) await batch.commit();
      }
    }
    const saved = await ref.get();
    return Response.json({ conversation: serializeConversation(saved.id, saved.data(), actor.id) });
  } catch (error) {
    return authorizationErrorResponse(error, "The conversation could not be updated.");
  }
}
