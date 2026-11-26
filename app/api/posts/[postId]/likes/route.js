import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { createNotification } from "@/lib/notifications/server";
import { isDocumentId } from "@/lib/social/validation";

function likesRef(db, userId, postId) {
  return db.collection(collections.likes).doc(`${userId}_${postId}`);
}

export async function POST(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to like a post.");
    const { postId } = await params;
    if (!isDocumentId(postId)) throw new AuthorizationError(400, "INVALID_POST", "The post ID is invalid.");

    const postRef = actor.db.collection(collections.posts).doc(postId);
    const likeRef = likesRef(actor.db, actor.id, postId);
    const result = await actor.db.runTransaction(async (transaction) => {
      const [postSnapshot, likeSnapshot] = await Promise.all([
        transaction.get(postRef),
        transaction.get(likeRef),
      ]);
      if (!postSnapshot.exists || postSnapshot.data().visibility !== "public" || postSnapshot.data().status === "removed") {
        throw new AuthorizationError(404, "POST_NOT_FOUND", "This post is unavailable.");
      }
      const count = Math.max(0, Number(postSnapshot.data().likeCount) || 0);
      if (likeSnapshot.exists) {
        transaction.delete(likeRef);
        transaction.update(postRef, { likeCount: Math.max(0, count - 1), updatedAt: FieldValue.serverTimestamp() });
        return { liked: false, likeCount: Math.max(0, count - 1) };
      }
      transaction.create(likeRef, { userId: actor.id, postId, createdAt: FieldValue.serverTimestamp() });
      transaction.update(postRef, { likeCount: count + 1, updatedAt: FieldValue.serverTimestamp() });
      return { liked: true, likeCount: count + 1, authorId: postSnapshot.data().authorId };
    });
    if (result.liked && result.authorId !== actor.id) {
      await createNotification(actor.db, result.authorId, "like", `${actor.profile.name || "A member"} liked your post.`, `/feed?post=${encodeURIComponent(postId)}`);
    }
    delete result.authorId;
    return Response.json(result);
  } catch (error) {
    return authorizationErrorResponse(error, "The like could not be saved.");
  }
}
