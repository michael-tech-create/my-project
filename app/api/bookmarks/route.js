import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { loadAuthorProfiles, serializePost } from "@/lib/social/server";
import { isDocumentId } from "@/lib/social/validation";

export async function GET(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to view saved posts.");
    const url = new URL(request.url);
    const requestedLimit = Number.parseInt(url.searchParams.get("limit") || "20", 10);
    const limit = Number.isFinite(requestedLimit) ? Math.min(30, Math.max(5, requestedLimit)) : 20;
    let query = actor.db.collection(collections.bookmarks)
      .where("userId", "==", actor.id)
      .orderBy("createdAt", "desc");
    const cursor = url.searchParams.get("cursor");
    if (cursor) {
      if (!isDocumentId(cursor)) throw new AuthorizationError(400, "INVALID_CURSOR", "The saved posts cursor is invalid.");
      const snapshot = await actor.db.collection(collections.bookmarks).doc(cursor).get();
      if (!snapshot.exists || snapshot.data().userId !== actor.id) {
        throw new AuthorizationError(400, "INVALID_CURSOR", "The saved posts cursor has expired.");
      }
      query = query.startAfter(snapshot);
    }
    const result = await query.limit(limit + 1).get();
    const hasMore = result.docs.length > limit;
    const bookmarkDocs = hasMore ? result.docs.slice(0, limit) : result.docs;
    const postSnapshots = await Promise.all(bookmarkDocs.map((bookmark) =>
      actor.db.collection(collections.posts).doc(bookmark.data().postId).get()
    ));
    const available = postSnapshots.filter((post) =>
      post.exists && post.data().visibility === "public" && post.data().status !== "removed"
    );
    const profiles = await loadAuthorProfiles(actor.db, available.map((post) => post.data().authorId));
    const activePosts = available.filter((post) => profiles.get(post.data().authorId)?.accountStatus === "active");
    const posts = await Promise.all(activePosts.map(async (post) => {
      const [like, follow] = await Promise.all([
        actor.db.collection(collections.likes).doc(`${actor.id}_${post.id}`).get(),
        actor.db.collection(collections.follows).doc(`${actor.id}_${post.data().authorId}`).get(),
      ]);
      return serializePost(post, profiles.get(post.data().authorId), {
        bookmarked: true,
        liked: like.exists,
        following: follow.exists,
      });
    }));
    return Response.json({
      posts,
      nextCursor: hasMore ? bookmarkDocs.at(-1)?.id || null : null,
      hasMore,
    });
  } catch (error) {
    return authorizationErrorResponse(error, "Saved posts could not be loaded.");
  }
}
