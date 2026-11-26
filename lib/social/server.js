import { AuthorizationError } from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { withUserDefaults } from "@/lib/db/defaults";
import { getAdminFirestore, getAdminStorageBucket } from "@/lib/firebase/admin";
import { safeAuthor, timestampToIso } from "@/lib/social/validation";

export function requireSocialDb() {
  const db = getAdminFirestore();
  if (!db) {
    throw new AuthorizationError(
      503,
      "ADMIN_UNAVAILABLE",
      "The social feed requires Firebase Admin. Configure the values in .env.example."
    );
  }
  return db;
}

export async function loadAuthorProfiles(db, userIds) {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  if (!uniqueIds.length) return new Map();

  const snapshots = await db.getAll(
    ...uniqueIds.map((userId) => db.collection(collections.users).doc(userId))
  );
  return new Map(snapshots.map((snapshot) => [
    snapshot.id,
    snapshot.exists ? withUserDefaults(snapshot.data()) : null,
  ]));
}

export function serializePost(snapshot, authorProfile, interaction = {}) {
  const data = snapshot.data() || {};
  const source = data.type === "repost" && data.originalPost && typeof data.originalPost === "object"
    ? data.originalPost
    : null;
  return {
    id: snapshot.id,
    author: safeAuthor(data.authorId, authorProfile || data.authorSnapshot || {}),
    type: ["text", "project", "article", "repost"].includes(data.type) ? data.type : "text",
    text: typeof data.text === "string" ? data.text : "",
    projectTitle: typeof data.projectTitle === "string" ? data.projectTitle : "",
    projectUrl: typeof data.projectUrl === "string" ? data.projectUrl : "",
    hashtags: Array.isArray(data.hashtags) ? data.hashtags.slice(0, 20) : [],
    mentions: Array.isArray(data.mentions) ? data.mentions.slice(0, 20) : [],
    originalPost: source ? {
      id: source.id || "",
      authorId: source.authorId || "",
      authorSnapshot: safeAuthor(source.authorId, source.authorSnapshot || {}),
      type: ["text", "project", "article"].includes(source.type) ? source.type : "text",
      text: typeof source.text === "string" ? source.text : "",
      projectTitle: typeof source.projectTitle === "string" ? source.projectTitle : "",
      projectUrl: typeof source.projectUrl === "string" ? source.projectUrl : "",
      hashtags: Array.isArray(source.hashtags) ? source.hashtags.slice(0, 20) : [],
      media: Array.isArray(source.media) ? source.media.slice(0, 4).map((item) => ({
        url: typeof item.url === "string" ? item.url : "",
        type: item.type === "video" ? "video" : "image",
        mimeType: typeof item.mimeType === "string" ? item.mimeType : "",
        alt: typeof item.alt === "string" ? item.alt : "",
      })).filter((item) => item.url.startsWith("https://")) : [],
    } : null,
    media: Array.isArray(data.media) ? data.media.slice(0, 4).map((item) => ({
      url: typeof item.url === "string" ? item.url : "",
      type: item.type === "video" ? "video" : "image",
      mimeType: typeof item.mimeType === "string" ? item.mimeType : "",
      alt: typeof item.alt === "string" ? item.alt : "",
    })).filter((item) => item.url.startsWith("https://")) : [],
    likeCount: Number.isSafeInteger(data.likeCount) ? Math.max(0, data.likeCount) : 0,
    commentCount: Number.isSafeInteger(data.commentCount) ? Math.max(0, data.commentCount) : 0,
    repostCount: Number.isSafeInteger(data.repostCount) ? Math.max(0, data.repostCount) : 0,
    liked: interaction.liked === true,
    bookmarked: interaction.bookmarked === true,
    following: interaction.following === true,
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export async function resolveSocialMediaUploads(actor, media = []) {
  if (!media?.length) return [];
  const bucket = getAdminStorageBucket();
  if (!bucket) {
    throw new AuthorizationError(
      503,
      "STORAGE_UNAVAILABLE",
      "Media uploads require AUTH_FIREBASE_STORAGE_BUCKET. Configure it in .env.local."
    );
  }

  const resolved = [];
  for (const item of media) {
    const expectedPrefix = `social/${actor.id}/`;
    const objectPath = item.objectPath;
    if (typeof objectPath !== "string" || !objectPath.startsWith(expectedPrefix) || objectPath.includes("..")) {
      throw new AuthorizationError(400, "INVALID_MEDIA", "You can attach only media uploaded to your own account.");
    }

    try {
      const file = bucket.file(objectPath);
      const [metadata] = await file.getMetadata();
      const contentType = metadata.contentType || "";
      const ownerId = metadata.metadata?.ownerId;
      const token = metadata.metadata?.firebaseStorageDownloadTokens;
      if (ownerId !== actor.id || metadata.metadata?.attachedPostId || !token || (!contentType.startsWith("image/") && !contentType.startsWith("video/"))) {
        throw new AuthorizationError(400, "INVALID_MEDIA", "One of the uploaded files cannot be attached.");
      }
      resolved.push({
        objectPath,
        url: `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket.name)}/o/${encodeURIComponent(objectPath)}?alt=media&token=${encodeURIComponent(token)}`,
        type: contentType.startsWith("video/") ? "video" : "image",
        mimeType: contentType,
        alt: item.alt,
        size: Number(metadata.size) || 0,
      });
    } catch (error) {
      if (error instanceof AuthorizationError) throw error;
      console.error("Social media metadata could not be verified.", error);
      throw new AuthorizationError(400, "INVALID_MEDIA", "One of the uploaded files is unavailable. Upload it again.");
    }
  }
  return resolved;
}

export async function markSocialMediaAttached(actor, media, postId) {
  if (!media?.length) return;
  const bucket = getAdminStorageBucket();
  if (!bucket) return;
  await Promise.all(media.map(async (item) => {
    try {
      const file = bucket.file(item.objectPath);
      const [metadata] = await file.getMetadata();
      if (metadata.metadata?.ownerId !== actor.id) return;
      await file.setMetadata({
        metadata: { ...metadata.metadata, attachedPostId: postId },
      });
    } catch (error) {
      console.error("Social media ownership metadata could not be updated.", error);
    }
  }));
}

export async function deleteSocialMediaForPost(actor, media, postId) {
  if (!media?.length) return;
  const bucket = getAdminStorageBucket();
  if (!bucket) return;
  await Promise.all(media.map(async (item) => {
    if (typeof item.objectPath !== "string" || !item.objectPath.startsWith(`social/${actor.id}/`)) return;
    try {
      const file = bucket.file(item.objectPath);
      const [metadata] = await file.getMetadata();
      if (metadata.metadata?.ownerId === actor.id && metadata.metadata?.attachedPostId === postId) {
        await file.delete({ ignoreNotFound: true });
      }
    } catch (error) {
      console.error("Social media cleanup failed.", error);
    }
  }));
}

export function serializeComment(snapshot, profile) {
  const data = snapshot.data() || {};
  return {
    id: snapshot.id,
    postId: data.postId,
    parentCommentId: data.parentCommentId || "",
    text: typeof data.text === "string" ? data.text : "",
    author: safeAuthor(data.authorId, profile || {}),
    createdAt: timestampToIso(data.createdAt),
  };
}
