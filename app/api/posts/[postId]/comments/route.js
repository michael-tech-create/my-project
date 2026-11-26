import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { createNotification } from "@/lib/notifications/server";
import { loadAuthorProfiles, requireSocialDb, serializeComment } from "@/lib/social/server";
import { isDocumentId, safeAuthor, validateComment } from "@/lib/social/validation";

export async function GET(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    const db = actor?.db || requireSocialDb();
    const { postId } = await params;
    if (!isDocumentId(postId)) throw new AuthorizationError(400, "INVALID_POST", "The post ID is invalid.");
    const postSnapshot = await db.collection(collections.posts).doc(postId).get();
    if (!postSnapshot.exists || postSnapshot.data().visibility !== "public" || postSnapshot.data().status === "removed") {
      throw new AuthorizationError(404, "POST_NOT_FOUND", "This post is unavailable.");
    }

    const url = new URL(request.url);
    const limitValue = Number.parseInt(url.searchParams.get("limit") || "20", 10);
    const limit = Number.isFinite(limitValue) ? Math.min(30, Math.max(5, limitValue)) : 20;
    let query = db.collection(collections.comments)
      .where("postId", "==", postId)
      .orderBy("createdAt", "desc");
    const cursor = url.searchParams.get("cursor");
    if (cursor) {
      if (!isDocumentId(cursor)) throw new AuthorizationError(400, "INVALID_CURSOR", "The comments cursor is invalid.");
      const cursorSnapshot = await db.collection(collections.comments).doc(cursor).get();
      if (!cursorSnapshot.exists || cursorSnapshot.data().postId !== postId) {
        throw new AuthorizationError(400, "INVALID_CURSOR", "The comments cursor has expired.");
      }
      query = query.startAfter(cursorSnapshot);
    }
    const result = await query.limit(limit + 1).get();
    const hasMore = result.docs.length > limit;
    const docs = hasMore ? result.docs.slice(0, limit) : result.docs;
    const profiles = await loadAuthorProfiles(db, docs.map((doc) => doc.data().authorId));
    return Response.json({
      comments: docs.map((doc) => serializeComment(doc, profiles.get(doc.data().authorId))),
      nextCursor: hasMore ? docs.at(-1)?.id || null : null,
      hasMore,
    });
  } catch (error) {
    return authorizationErrorResponse(error, "Comments could not be loaded.");
  }
}

export async function POST(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to comment.");
    const { postId } = await params;
    if (!isDocumentId(postId)) throw new AuthorizationError(400, "INVALID_POST", "The post ID is invalid.");
    const body = await readJsonBody(request);
    const validation = validateComment(body);
    if (validation.error) throw new AuthorizationError(400, "INVALID_COMMENT", validation.error);

    const postRef = actor.db.collection(collections.posts).doc(postId);
    const commentRef = actor.db.collection(collections.comments).doc();
    const parentRef = validation.value.parentCommentId
      ? actor.db.collection(collections.comments).doc(validation.value.parentCommentId)
      : null;
    let postAuthorId = "";
    await actor.db.runTransaction(async (transaction) => {
      const postSnapshot = await transaction.get(postRef);
      if (!postSnapshot.exists || postSnapshot.data().visibility !== "public" || postSnapshot.data().status === "removed") {
        throw new AuthorizationError(404, "POST_NOT_FOUND", "This post is unavailable.");
      }
      postAuthorId = postSnapshot.data().authorId;
      if (parentRef) {
        const parentSnapshot = await transaction.get(parentRef);
        if (!parentSnapshot.exists || parentSnapshot.data().postId !== postId || parentSnapshot.data().parentCommentId) {
          throw new AuthorizationError(400, "INVALID_REPLY", "Replies can target a top-level comment on this post.");
        }
      }
      transaction.create(commentRef, {
        postId,
        authorId: actor.id,
        parentCommentId: validation.value.parentCommentId,
        text: validation.value.text,
        createdAt: FieldValue.serverTimestamp(),
      });
      transaction.update(postRef, {
        commentCount: Math.max(0, Number(postSnapshot.data().commentCount) || 0) + 1,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });
    const saved = await commentRef.get();
    if (postAuthorId && postAuthorId !== actor.id) {
      await createNotification(actor.db, postAuthorId, "comment", `${actor.profile.name || "A member"} commented on your post.`, `/feed?post=${encodeURIComponent(postId)}`);
    }
    return Response.json({ comment: serializeComment(saved, safeAuthor(actor.id, actor.profile)) }, { status: 201 });
  } catch (error) {
    return authorizationErrorResponse(error, "Your comment could not be published.");
  }
}
