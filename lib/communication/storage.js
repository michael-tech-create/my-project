import { AuthorizationError } from "@/lib/auth/authorization";
import { getAdminStorageBucket } from "@/lib/firebase/admin";

export async function resolveMessageAttachment(actor, conversationId, objectPath) {
  if (typeof objectPath !== "string" || !objectPath.startsWith(`messages/${conversationId}/${actor.id}/`) || objectPath.includes("..")) {
    throw new AuthorizationError(400, "INVALID_ATTACHMENT", "Choose a file uploaded by your account to this conversation.");
  }
  const bucket = getAdminStorageBucket();
  if (!bucket) throw new AuthorizationError(503, "STORAGE_UNAVAILABLE", "Configure AUTH_FIREBASE_STORAGE_BUCKET to enable message attachments.");
  try {
    const file = bucket.file(objectPath);
    const [metadata] = await file.getMetadata();
    const ownerId = metadata.metadata?.ownerId;
    const storedConversationId = metadata.metadata?.conversationId;
    const contentType = metadata.contentType || "";
    if (ownerId !== actor.id || storedConversationId !== conversationId || metadata.metadata?.attachedMessageId) {
      throw new AuthorizationError(400, "INVALID_ATTACHMENT", "This upload cannot be attached to the message.");
    }
    const name = String(metadata.metadata?.originalName || "Attachment").slice(0, 120);
    const type = contentType.startsWith("image/") ? "image" : contentType === "application/pdf" ? "document" : "";
    if (!type) throw new AuthorizationError(415, "UNSUPPORTED_FILE", "Attach a supported image or PDF document.");
    return {
      objectPath,
      name,
      url: `/api/conversations/${encodeURIComponent(conversationId)}/attachments?path=${encodeURIComponent(objectPath)}`,
      type,
      mimeType: contentType,
      size: Number(metadata.size) || 0,
    };
  } catch (error) {
    if (error instanceof AuthorizationError) throw error;
    throw new AuthorizationError(400, "INVALID_ATTACHMENT", "This upload is unavailable. Upload the file again.");
  }
}

export async function markMessageAttachmentAttached(attachment, messageId) {
  if (!attachment?.objectPath) return;
  const bucket = getAdminStorageBucket();
  if (!bucket) return;
  try {
    const file = bucket.file(attachment.objectPath);
    const [metadata] = await file.getMetadata();
    await file.setMetadata({ metadata: { ...metadata.metadata, attachedMessageId: messageId } });
  } catch (error) {
    console.error("Message attachment ownership metadata could not be updated.", error);
  }
}
