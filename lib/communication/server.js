import { safeAuthor, timestampToIso } from "@/lib/social/validation";
import { AuthorizationError } from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";

export function isConversationParticipant(data, userId) {
  return Array.isArray(data?.participantIds) && data.participantIds.includes(userId);
}

export function blockDocumentId(blockerId, blockedId) {
  return `${blockerId}_${blockedId}`;
}

export async function assertNoParticipantBlocks(reader, db, actorId, participantIds) {
  const others = [...new Set(participantIds.filter((id) => id && id !== actorId))];
  const refs = others.flatMap((id) => [
    db.collection(collections.blocks).doc(blockDocumentId(actorId, id)),
    db.collection(collections.blocks).doc(blockDocumentId(id, actorId)),
  ]);
  const snapshots = await Promise.all(refs.map((ref) => reader.get(ref)));
  if (snapshots.some((snapshot) => snapshot.exists)) {
    throw new AuthorizationError(403, "MEMBER_BLOCKED", "Messaging is unavailable because a participant has blocked another member.");
  }
}

export function serializeConversation(id, data = {}, actorId = "") {
  const participants = Array.isArray(data.participantIds) ? data.participantIds : [];
  const snapshots = data.participantProfiles && typeof data.participantProfiles === "object"
    ? data.participantProfiles
    : {};
  const lastMessage = data.lastMessage && typeof data.lastMessage === "object" ? data.lastMessage : null;
  const unreadCounts = data.unreadCounts && typeof data.unreadCounts === "object" ? data.unreadCounts : {};
  return {
    id,
    type: data.type === "group" ? "group" : "direct",
    name: typeof data.name === "string" ? data.name : "",
    participants: participants.map((userId) => safeAuthor(userId, snapshots[userId] || {})),
    participantIds: participants,
    lastMessage: lastMessage ? {
      senderId: lastMessage.senderId || "",
      text: typeof lastMessage.text === "string" ? lastMessage.text : "",
      attachmentName: typeof lastMessage.attachmentName === "string" ? lastMessage.attachmentName : "",
      createdAt: timestampToIso(data.lastMessageAt),
    } : null,
    unreadCount: Number.isSafeInteger(unreadCounts[actorId]) ? Math.max(0, unreadCounts[actorId]) : 0,
    archived: Array.isArray(data.archivedBy) && data.archivedBy.includes(actorId),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export function serializeMessage(snapshot) {
  const data = snapshot.data() || {};
  return {
    id: snapshot.id,
    conversationId: data.conversationId || "",
    senderId: data.senderId || "",
    sender: safeAuthor(data.senderId, data.senderSnapshot || {}),
    text: typeof data.text === "string" ? data.text : "",
    attachment: data.attachment && typeof data.attachment === "object" ? {
      name: String(data.attachment.name || "Attachment").slice(0, 120),
      url: typeof data.attachment.url === "string" && data.attachment.url.startsWith("/api/conversations/") ? data.attachment.url : "",
      type: data.attachment.type === "image" ? "image" : "document",
      mimeType: typeof data.attachment.mimeType === "string" ? data.attachment.mimeType : "",
      size: Number(data.attachment.size) || 0,
    } : null,
    replyTo: data.replyTo && typeof data.replyTo === "object" ? {
      id: data.replyTo.id || "",
      sender: safeAuthor(data.replyTo.senderId, data.replyTo.senderSnapshot || {}),
      text: typeof data.replyTo.text === "string" ? data.replyTo.text.slice(0, 240) : "",
      attachmentName: typeof data.replyTo.attachmentName === "string" ? data.replyTo.attachmentName.slice(0, 120) : "",
    } : null,
    createdAt: timestampToIso(data.createdAt),
    readBy: Array.isArray(data.readBy) ? data.readBy : [],
  };
}
