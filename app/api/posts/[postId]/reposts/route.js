import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { safeAuthor } from "@/lib/social/validation";

function repostId(userId, postId) {
  return `repost_${createHash("sha256").update(`${userId}:${postId}`).digest("hex")}`;
}

export async function POST(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to repost.");
    const { postId } = await params;
    if (!postId || postId.includes("/")) throw new AuthorizationError(400, "INVALID_POST", "The post ID is invalid.");
    const originalRef = actor.db.collection(collections.posts).doc(postId);
    const repostRef = actor.db.collection(collections.posts).doc(repostId(actor.id, postId));
    const result = await actor.db.runTransaction(async (transaction) => {
      const [originalSnapshot, repostSnapshot] = await Promise.all([
        transaction.get(originalRef), transaction.get(repostRef),
      ]);
      if (!originalSnapshot.exists || originalSnapshot.data().visibility !== "public" || originalSnapshot.data().status === "removed") {
        throw new AuthorizationError(404, "POST_NOT_FOUND", "This post is unavailable.");
      }
      if (repostSnapshot.exists) return { reposted: true, changed: false, repostId: repostRef.id };
      const original = originalSnapshot.data();
      transaction.create(repostRef, {
        authorId: actor.id,
        authorSnapshot: safeAuthor(actor.id, actor.profile),
        type: "repost",
        text: "",
        originalPost: {
          id: originalSnapshot.id,
          authorId: original.authorId,
          authorSnapshot: original.authorSnapshot || {},
          type: original.type,
          text: original.text || "",
          projectTitle: original.projectTitle || "",
          projectUrl: original.projectUrl || "",
          hashtags: Array.isArray(original.hashtags) ? original.hashtags : [],
          mentions: Array.isArray(original.mentions) ? original.mentions : [],
          media: Array.isArray(original.media) ? original.media.slice(0, 4) : [],
        },
        visibility: "public",
        status: "active",
        likeCount: 0,
        commentCount: 0,
        repostCount: 0,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      transaction.update(originalRef, {
        repostCount: Math.max(0, Number(original.repostCount) || 0) + 1,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return { reposted: true, changed: true, repostId: repostRef.id };
    });
    return Response.json(result);
  } catch (error) {
    return authorizationErrorResponse(error, "The repost could not be saved.");
  }
}

export async function DELETE(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to remove a repost.");
    const { postId } = await params;
    if (!postId || postId.includes("/")) throw new AuthorizationError(400, "INVALID_POST", "The post ID is invalid.");
    const originalRef = actor.db.collection(collections.posts).doc(postId);
    const repostRef = actor.db.collection(collections.posts).doc(repostId(actor.id, postId));
    const result = await actor.db.runTransaction(async (transaction) => {
      const [originalSnapshot, repostSnapshot] = await Promise.all([
        transaction.get(originalRef), transaction.get(repostRef),
      ]);
      if (!repostSnapshot.exists) return { reposted: false, changed: false };
      transaction.delete(repostRef);
      if (originalSnapshot.exists) {
        transaction.update(originalRef, {
          repostCount: Math.max(0, (Number(originalSnapshot.data().repostCount) || 0) - 1),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      return { reposted: false, changed: true };
    });
    return Response.json(result);
  } catch (error) {
    return authorizationErrorResponse(error, "The repost could not be removed.");
  }
}
