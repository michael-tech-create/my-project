import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { createNotification } from "@/lib/notifications/server";
import { assertNoParticipantBlocks, isConversationParticipant, serializeMessage } from "@/lib/communication/server";
import { markMessageAttachmentAttached, resolveMessageAttachment } from "@/lib/communication/storage";
import { isDocumentId, safeAuthor } from "@/lib/social/validation";

export async function GET(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to view messages.");
    const { conversationId } = await params;
    if (!isDocumentId(conversationId)) throw new AuthorizationError(400, "INVALID_CONVERSATION", "The conversation ID is invalid.");
    const conversation = await actor.db.collection(collections.conversations).doc(conversationId).get();
    if (!conversation.exists || !isConversationParticipant(conversation.data(), actor.id)) {
      throw new AuthorizationError(404, "CONVERSATION_NOT_FOUND", "This conversation is not available to your account.");
    }
    const url = new URL(request.url);
    const requestedLimit = Number.parseInt(url.searchParams.get("limit") || "30", 10);
    const limit = Number.isFinite(requestedLimit) ? Math.min(50, Math.max(5, requestedLimit)) : 30;
    let query = actor.db.collection(collections.conversations).doc(conversationId)
      .collection(collections.messages)
      .orderBy("createdAt", "desc");
    const cursor = url.searchParams.get("cursor");
    if (cursor) {
      if (!isDocumentId(cursor)) throw new AuthorizationError(400, "INVALID_CURSOR", "The message cursor is invalid.");
      const cursorSnapshot = await actor.db.collection(collections.conversations).doc(conversationId)
        .collection(collections.messages).doc(cursor).get();
      if (!cursorSnapshot.exists) throw new AuthorizationError(400, "INVALID_CURSOR", "The message cursor has expired.");
      query = query.startAfter(cursorSnapshot);
    }
    const result = await query.limit(limit + 1).get();
    const hasMore = result.docs.length > limit;
    const docs = hasMore ? result.docs.slice(0, limit) : result.docs;
    return Response.json({
      messages: docs.map(serializeMessage).reverse(),
      nextCursor: hasMore ? docs.at(-1)?.id || null : null,
      hasMore,
    });
  } catch (error) {
    return authorizationErrorResponse(error, "Messages could not be loaded.");
  }
}

export async function POST(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to send a message.");
    const { conversationId } = await params;
    if (!isDocumentId(conversationId)) throw new AuthorizationError(400, "INVALID_CONVERSATION", "The conversation ID is invalid.");
    const body = await readJsonBody(request);
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (text.length > 4000 || (!text && !body.attachment?.objectPath)) {
      throw new AuthorizationError(400, "INVALID_MESSAGE", "Messages need text or an attachment and can contain up to 4,000 characters.");
    }
    const attachment = body.attachment?.objectPath
      ? await resolveMessageAttachment(actor, conversationId, body.attachment.objectPath)
      : null;

    const conversationRef = actor.db.collection(collections.conversations).doc(conversationId);
    const messageRef = conversationRef.collection(collections.messages).doc();
    const replyRef = body.replyToMessageId && isDocumentId(body.replyToMessageId)
      ? conversationRef.collection(collections.messages).doc(body.replyToMessageId)
      : null;
    if (body.replyToMessageId && !replyRef) throw new AuthorizationError(400, "INVALID_REPLY", "Choose a valid message to reply to.");
    let recipientIds = [];
    let replyTo = null;
    await actor.db.runTransaction(async (transaction) => {
      const conversation = await transaction.get(conversationRef);
      if (!conversation.exists || !isConversationParticipant(conversation.data(), actor.id)) {
        throw new AuthorizationError(404, "CONVERSATION_NOT_FOUND", "This conversation is not available to your account.");
      }
      const data = conversation.data();
      await assertNoParticipantBlocks(transaction, actor.db, actor.id, data.participantIds || []);
      if (replyRef) {
        const originalMessage = await transaction.get(replyRef);
        if (!originalMessage.exists) throw new AuthorizationError(404, "MESSAGE_NOT_FOUND", "The message you are replying to is unavailable.");
        const original = originalMessage.data();
        replyTo = {
          id: originalMessage.id,
          senderId: original.senderId,
          senderSnapshot: original.senderSnapshot || {},
          text: original.text || "",
          attachmentName: original.attachment?.name || "",
        };
      }
      recipientIds = (data.participantIds || []).filter((id) => id !== actor.id);
      const unreadCounts = { ...(data.unreadCounts || {}) };
      recipientIds.forEach((id) => { unreadCounts[id] = Math.max(0, Number(unreadCounts[id]) || 0) + 1; });
      unreadCounts[actor.id] = 0;
      const now = FieldValue.serverTimestamp();
      transaction.create(messageRef, {
        conversationId,
        senderId: actor.id,
        senderSnapshot: safeAuthor(actor.id, actor.profile),
        text,
        ...(attachment ? { attachment } : {}),
        ...(replyTo ? { replyTo } : {}),
        readBy: [actor.id],
        createdAt: now,
      });
      transaction.update(conversationRef, {
        lastMessage: { senderId: actor.id, text: text.slice(0, 180), attachmentName: attachment?.name || "" },
        lastMessageAt: now,
        unreadCounts,
        updatedAt: now,
      });
    });
    if (attachment) await markMessageAttachmentAttached(attachment, messageRef.id);
    const saved = await messageRef.get();
    await Promise.all(recipientIds.map((recipientId) =>
      createNotification(actor.db, recipientId, "message", text
        ? `${actor.profile.name || "A member"}: ${text.slice(0, 100)}`
        : `${actor.profile.name || "A member"} sent you an attachment.`, `/messages?conversation=${encodeURIComponent(conversationId)}`)
    ));
    return Response.json({ message: serializeMessage(saved) }, { status: 201 });
  } catch (error) {
    return authorizationErrorResponse(error, "The message could not be sent.");
  }
}
