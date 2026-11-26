import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { isConversationParticipant } from "@/lib/communication/server";
import { getAdminStorageBucket } from "@/lib/firebase/admin";
import { isDocumentId } from "@/lib/social/validation";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"]);

export async function GET(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to download this attachment.");
    const { conversationId } = await params;
    if (!isDocumentId(conversationId)) throw new AuthorizationError(400, "INVALID_CONVERSATION", "The conversation ID is invalid.");
    const conversation = await actor.db.collection(collections.conversations).doc(conversationId).get();
    if (!conversation.exists || !isConversationParticipant(conversation.data(), actor.id)) {
      throw new AuthorizationError(404, "CONVERSATION_NOT_FOUND", "This conversation is not available to your account.");
    }
    const objectPath = new URL(request.url).searchParams.get("path") || "";
    if (!objectPath.startsWith(`messages/${conversationId}/`) || objectPath.includes("..")) {
      throw new AuthorizationError(400, "INVALID_ATTACHMENT", "This attachment path is invalid.");
    }
    const bucket = getAdminStorageBucket();
    if (!bucket) throw new AuthorizationError(503, "STORAGE_UNAVAILABLE", "Message storage is not configured.");
    const file = bucket.file(objectPath);
    const [metadata] = await file.getMetadata();
    const contentType = metadata.contentType || "application/octet-stream";
    if (metadata.metadata?.conversationId !== conversationId || !metadata.metadata?.attachedMessageId || !ALLOWED_TYPES.has(contentType)) {
      throw new AuthorizationError(404, "ATTACHMENT_NOT_FOUND", "This attachment is unavailable.");
    }
    const [buffer] = await file.download();
    const originalName = String(metadata.metadata?.originalName || "Attachment").replace(/[\r\n"\\]/g, "_").slice(0, 120);
    const fallbackName = originalName.replace(/[^\x20-\x7E]/g, "_");
    const disposition = contentType.startsWith("image/") ? "inline" : "attachment";
    return new Response(buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.length),
        "Content-Disposition": `${disposition}; filename="${fallbackName}"; filename*=UTF-8''${encodeURIComponent(originalName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch (error) {
    return authorizationErrorResponse(error, "The attachment could not be downloaded.");
  }
}
