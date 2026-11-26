import { randomUUID } from "node:crypto";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { getAdminStorageBucket } from "@/lib/firebase/admin";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_VIDEO_BYTES = 20 * 1024 * 1024;
const CONTENT_TYPES = {
  "image/jpeg": { extension: "jpg", kind: "image", limit: MAX_IMAGE_BYTES },
  "image/png": { extension: "png", kind: "image", limit: MAX_IMAGE_BYTES },
  "image/webp": { extension: "webp", kind: "image", limit: MAX_IMAGE_BYTES },
  "image/gif": { extension: "gif", kind: "image", limit: MAX_IMAGE_BYTES },
  "video/mp4": { extension: "mp4", kind: "video", limit: MAX_VIDEO_BYTES },
  "video/webm": { extension: "webm", kind: "video", limit: MAX_VIDEO_BYTES },
};

function detectContentType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buffer.length >= 6 && ["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6))) return "image/gif";
  if (buffer.length >= 12 && buffer.toString("ascii", 4, 8) === "ftyp") return "video/mp4";
  if (buffer.length >= 4 && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return "video/webm";
  return "";
}

export async function DELETE(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to remove an upload.");
    const body = await readJsonBody(request);
    const objectPath = body.objectPath;
    if (typeof objectPath !== "string" || !objectPath.startsWith(`social/${actor.id}/`) || objectPath.includes("..")) {
      throw new AuthorizationError(400, "INVALID_MEDIA", "This upload does not belong to your account.");
    }
    const bucket = getAdminStorageBucket();
    if (!bucket) throw new AuthorizationError(503, "STORAGE_UNAVAILABLE", "Media storage is not configured.");
    const file = bucket.file(objectPath);
    const [metadata] = await file.getMetadata();
    if (metadata.metadata?.ownerId !== actor.id || metadata.metadata?.attachedPostId) {
      throw new AuthorizationError(403, "MEDIA_ATTACHED", "This media is attached to a post and cannot be removed here.");
    }
    await file.delete({ ignoreNotFound: true });
    return Response.json({ removed: true });
  } catch (error) {
    return authorizationErrorResponse(error, "The media upload could not be removed.");
  }
}

export async function POST(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to upload media.");
    const contentLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_VIDEO_BYTES + 1024 * 1024) {
      throw new AuthorizationError(413, "FILE_TOO_LARGE", "Choose a video smaller than 20 MB.");
    }
    const bucket = getAdminStorageBucket();
    if (!bucket) {
      throw new AuthorizationError(503, "STORAGE_UNAVAILABLE", "Configure AUTH_FIREBASE_STORAGE_BUCKET to enable post media uploads.");
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file.arrayBuffer !== "function" || typeof file.size !== "number") {
      throw new AuthorizationError(400, "FILE_REQUIRED", "Choose an image or video to upload.");
    }
    if (file.size < 1 || file.size > MAX_VIDEO_BYTES) {
      throw new AuthorizationError(413, "FILE_TOO_LARGE", "Images can be up to 8 MB and videos up to 20 MB.");
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const contentType = detectContentType(buffer);
    const configuration = CONTENT_TYPES[contentType];
    if (!configuration || file.type !== contentType) {
      throw new AuthorizationError(415, "UNSUPPORTED_FILE", "Upload a JPEG, PNG, WebP, GIF, MP4, or WebM file.");
    }
    if (buffer.length > configuration.limit) {
      throw new AuthorizationError(413, "FILE_TOO_LARGE", configuration.kind === "image" ? "Images can be up to 8 MB." : "Videos can be up to 20 MB.");
    }

    const objectPath = `social/${actor.id}/${randomUUID()}.${configuration.extension}`;
    const token = randomUUID();
    const fileRef = bucket.file(objectPath);
    await fileRef.save(buffer, {
      resumable: false,
      metadata: {
        contentType,
        cacheControl: "public, max-age=3600",
        metadata: {
          ownerId: actor.id,
          firebaseStorageDownloadTokens: token,
        },
      },
    });

    const alt = typeof form.get("alt") === "string" ? form.get("alt").trim().slice(0, 140) : "";
    return Response.json({
      media: {
        objectPath,
        url: `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket.name)}/o/${encodeURIComponent(objectPath)}?alt=media&token=${encodeURIComponent(token)}`,
        type: configuration.kind,
        mimeType: contentType,
        alt,
        size: buffer.length,
      },
    }, { status: 201 });
  } catch (error) {
    return authorizationErrorResponse(error, "The media upload could not be completed.");
  }
}
