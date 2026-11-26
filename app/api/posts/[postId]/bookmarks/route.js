import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { isDocumentId } from "@/lib/social/validation";

export async function POST(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to save posts.");
    const { postId } = await params;
    if (!isDocumentId(postId)) throw new AuthorizationError(400, "INVALID_POST", "The post ID is invalid.");
    const postRef = actor.db.collection(collections.posts).doc(postId);
    const bookmarkRef = actor.db.collection(collections.bookmarks).doc(`${actor.id}_${postId}`);
    const result = await actor.db.runTransaction(async (transaction) => {
      const [postSnapshot, bookmarkSnapshot] = await Promise.all([
        transaction.get(postRef),
        transaction.get(bookmarkRef),
      ]);
      if (!postSnapshot.exists || postSnapshot.data().visibility !== "public" || postSnapshot.data().status === "removed") {
        throw new AuthorizationError(404, "POST_NOT_FOUND", "This post is unavailable.");
      }
      if (bookmarkSnapshot.exists) {
        transaction.delete(bookmarkRef);
        return { bookmarked: false };
      }
      transaction.create(bookmarkRef, { userId: actor.id, postId, createdAt: FieldValue.serverTimestamp() });
      return { bookmarked: true };
    });
    return Response.json(result);
  } catch (error) {
    return authorizationErrorResponse(error, "The bookmark could not be saved.");
  }
}
