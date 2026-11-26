import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { withUserDefaults } from "@/lib/db/defaults";
import { loadAuthorProfiles, markSocialMediaAttached, requireSocialDb, resolveSocialMediaUploads, serializePost } from "@/lib/social/server";
import { getHashtags, getMentions, isDocumentId, safeAuthor, validatePost } from "@/lib/social/validation";

function safeLimit(value) {
  const parsed = Number.parseInt(value || "20", 10);
  return Number.isFinite(parsed) ? Math.min(30, Math.max(5, parsed)) : 20;
}

export async function GET(request) {
  try {
    const actor = await getAuthenticatedActor();
    const db = actor?.db || requireSocialDb();
    const url = new URL(request.url);
    const limit = safeLimit(url.searchParams.get("limit"));
    const cursor = url.searchParams.get("cursor");
    const authorId = url.searchParams.get("authorId");
    const queryText = (url.searchParams.get("q") || "").trim().toLocaleLowerCase().slice(0, 80);
    const includeTrending = url.searchParams.get("trending") === "1";
    const followingOnly = url.searchParams.get("following") === "1";
    if (followingOnly && !actor) {
      throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to view posts from members you follow.");
    }

    let query = db.collection(collections.posts).orderBy("createdAt", "desc");
    if (cursor) {
      if (!isDocumentId(cursor)) {
        throw new AuthorizationError(400, "INVALID_CURSOR", "The feed cursor is invalid.");
      }
      const cursorSnapshot = await db.collection(collections.posts).doc(cursor).get();
      if (!cursorSnapshot.exists) {
        throw new AuthorizationError(400, "INVALID_CURSOR", "The feed cursor has expired. Refresh the feed.");
      }
      query = query.startAfter(cursorSnapshot);
    }

    const scanLimit = queryText || authorId || followingOnly ? 100 : limit + 1;
    const pageSnapshot = await query.limit(scanLimit).get();
    const rawDocs = pageSnapshot.docs;
    const hasMore = queryText || authorId || followingOnly
      ? rawDocs.length === scanLimit
      : rawDocs.length > limit;
    const pageDocs = queryText || authorId || followingOnly
      ? rawDocs
      : hasMore ? rawDocs.slice(0, limit) : rawDocs;
    const followedIds = new Set();
    if (followingOnly) {
      const follows = await db.collection(collections.follows)
        .where("followerId", "==", actor.id).limit(1000).get();
      follows.docs.forEach((doc) => followedIds.add(doc.data().followingId));
    }
    let visibleDocs = pageDocs.filter((doc) => {
      const post = doc.data();
      if (post.visibility !== "public" || post.status === "removed") return false;
      if (authorId && post.authorId !== authorId) return false;
      if (followingOnly && !followedIds.has(post.authorId)) return false;
      if (queryText) {
        const searchable = `${post.text || ""} ${post.projectTitle || ""} ${(post.hashtags || []).join(" ")}`.toLocaleLowerCase();
        const normalizedQuery = queryText.startsWith("#") ? queryText.slice(1) : queryText;
        if (!searchable.includes(normalizedQuery)) return false;
      }
      return true;
    });

    const profileMap = await loadAuthorProfiles(db, visibleDocs.map((doc) => doc.data().authorId));
    visibleDocs = visibleDocs.filter((doc) => profileMap.get(doc.data().authorId)?.accountStatus === "active");
    const interactionMap = new Map();
    if (actor && visibleDocs.length) {
      await Promise.all(visibleDocs.map(async (doc) => {
        const [like, bookmark, follow] = await Promise.all([
          db.collection(collections.likes).doc(`${actor.id}_${doc.id}`).get(),
          db.collection(collections.bookmarks).doc(`${actor.id}_${doc.id}`).get(),
          db.collection(collections.follows).doc(`${actor.id}_${doc.data().authorId}`).get(),
        ]);
        interactionMap.set(doc.id, { liked: like.exists, bookmarked: bookmark.exists, following: follow.exists });
      }));
    }

    let trending = [];
    if (includeTrending) {
      const recent = await db.collection(collections.posts).orderBy("createdAt", "desc").limit(200).get();
      const counts = new Map();
      recent.docs.forEach((doc) => {
        const post = doc.data();
        if (post.visibility !== "public" || post.status === "removed") return;
        (Array.isArray(post.hashtags) ? post.hashtags : []).forEach((tag) => {
          const normalized = String(tag).toLowerCase();
          if (normalized) counts.set(normalized, (counts.get(normalized) || 0) + 1);
        });
      });
      trending = [...counts.entries()]
        .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
        .slice(0, 8)
        .map(([tag, count]) => ({ tag, count }));
    }

    const moreAvailable = hasMore || visibleDocs.length > limit;
    return Response.json({
      posts: visibleDocs.slice(0, limit).map((doc) => serializePost(doc, profileMap.get(doc.data().authorId), interactionMap.get(doc.id))),
      nextCursor: moreAvailable
        ? ((queryText || authorId || followingOnly) && visibleDocs.length >= limit
          ? visibleDocs[limit - 1]?.id
          : pageDocs.at(-1)?.id) || null
        : null,
      hasMore: moreAvailable,
      trending,
      searchWindow: queryText ? "latest 100 posts" : undefined,
    });
  } catch (error) {
    return authorizationErrorResponse(error, "The social feed could not be loaded.");
  }
}

export async function POST(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to publish a post.");
    const body = await readJsonBody(request);
    const validation = validatePost(body);
    if (validation.error) throw new AuthorizationError(400, "INVALID_POST", validation.error);

    const db = actor.db;
    const postRef = db.collection(collections.posts).doc();
    const now = FieldValue.serverTimestamp();
    const authorSnapshot = safeAuthor(actor.id, actor.profile);
    const media = await resolveSocialMediaUploads(actor, validation.value.media || []);
    const post = {
      authorId: actor.id,
      authorSnapshot,
      ...validation.value,
      media,
      hashtags: getHashtags(validation.value.text),
      mentions: getMentions(validation.value.text),
      visibility: "public",
      status: "active",
      likeCount: 0,
      commentCount: 0,
      repostCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    await postRef.create(post);
    await markSocialMediaAttached(actor, media, postRef.id);
    const saved = await postRef.get();
    return Response.json({ post: serializePost(saved, withUserDefaults(actor.profile)) }, { status: 201 });
  } catch (error) {
    return authorizationErrorResponse(error, "Your post could not be published.");
  }
}
