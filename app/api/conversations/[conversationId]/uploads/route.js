import { randomUUID } from "node:crypto";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { isConversationParticipant } from "@/lib/communication/server";
import { getAdminStorageBucket } from "@/lib/firebase/admin";
import { isDocumentId } from "@/lib/social/validation";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const TYPES = {
  "image/jpeg": { extension: "jpg", limit: MAX_IMAGE_BYTES },
  "image/png": { extension: "png", limit: MAX_IMAGE_BYTES },
  "image/webp": { extension: "webp", limit: MAX_IMAGE_BYTES },
  "image/gif": { extension: "gif", limit: MAX_IMAGE_BYTES },
  "application/pdf": { extension: "pdf", limit: MAX_PDF_BYTES },
};

function detectType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buffer.length >= 6 && ["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6))) return "image/gif";
  if (buffer.length >= 5 && buffer.toString("ascii", 0, 5) === "%PDF-") return "application/pdf";
  return "";
}

async function getAuthorizedConversation(actor, conversationId) {
  if (!isDocumentId(conversationId)) throw new AuthorizationError(400, "INVALID_CONVERSATION", "The conversation ID is invalid.");
  const ref = actor.db.collection(collections.conversations).doc(conversationId);
  const snapshot = await ref.get();
  if (!snapshot.exists || !isConversationParticipant(snapshot.data(), actor.id)) {
    throw new AuthorizationError(404, "CONVERSATION_NOT_FOUND", "This conversation is not available to your account.");
  }
  return snapshot;
}

export async function POST(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to upload an attachment.");
    const { conversationId } = await params;
    await getAuthorizedConversation(actor, conversationId);
    const contentLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_PDF_BYTES + 1024 * 1024) {
      throw new AuthorizationError(413, "FILE_TOO_LARGE", "Images can be up to 8 MB and PDF files up to 10 MB.");
    }
    const bucket = getAdminStorageBucket();
    if (!bucket) throw new AuthorizationError(503, "STORAGE_UNAVAILABLE", "Configure AUTH_FIREBASE_STORAGE_BUCKET to enable message attachments.");
    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file.arrayBuffer !== "function" || typeof file.size !== "number") {
      throw new AuthorizationError(400, "FILE_REQUIRED", "Choose an image or PDF file.");
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const contentType = detectType(buffer);
    const type = TYPES[contentType];
    if (!type || file.type !== contentType) throw new AuthorizationError(415, "UNSUPPORTED_FILE", "Attach a JPEG, PNG, WebP, GIF, or PDF file.");
    if (buffer.length < 1 || buffer.length > type.limit) {
      throw new AuthorizationError(413, "FILE_TOO_LARGE", "Images can be up to 8 MB and PDF files up to 10 MB.");
    }
    const objectPath = `messages/${conversationId}/${actor.id}/${randomUUID()}.${type.extension}`;
    const safeName = String(file.name || "Attachment").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 120);
    await bucket.file(objectPath).save(buffer, {
      resumable: false,
      metadata: {
        contentType,
        cacheControl: "private, max-age=3600",
        metadata: { ownerId: actor.id, conversationId, originalName: safeName },
      },
    });
    return Response.json({
      attachment: {
        objectPath,
        name: safeName,
        url: `/api/conversations/${encodeURIComponent(conversationId)}/attachments?path=${encodeURIComponent(objectPath)}`,
        type: contentType.startsWith("image/") ? "image" : "document",
        mimeType: contentType,
        size: buffer.length,
      },
    }, { status: 201 });
  } catch (error) {
    return authorizationErrorResponse(error, "The attachment could not be uploaded.");
  }
}

export async function DELETE(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to remove an upload.");
    const { conversationId } = await params;
    await getAuthorizedConversation(actor, conversationId);
    const body = await readJsonBody(request);
    const prefix = `messages/${conversationId}/${actor.id}/`;
    if (typeof body.objectPath !== "string" || !body.objectPath.startsWith(prefix) || body.objectPath.includes("..")) {
      throw new AuthorizationError(400, "INVALID_ATTACHMENT", "This upload does not belong to your account.");
    }
    const bucket = getAdminStorageBucket();
    if (!bucket) throw new AuthorizationError(503, "STORAGE_UNAVAILABLE", "Message storage is not configured.");
    const file = bucket.file(body.objectPath);
    const [metadata] = await file.getMetadata();
    if (metadata.metadata?.ownerId !== actor.id || metadata.metadata?.conversationId !== conversationId || metadata.metadata?.attachedMessageId) {
      throw new AuthorizationError(403, "ATTACHMENT_IN_USE", "This upload cannot be removed here.");
    }
    await file.delete({ ignoreNotFound: true });
    return Response.json({ removed: true });
  } catch (error) {
    return authorizationErrorResponse(error, "The attachment upload could not be removed.");
  }
}
