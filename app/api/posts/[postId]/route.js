import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { deleteSocialMediaForPost, markSocialMediaAttached, resolveSocialMediaUploads, serializePost } from "@/lib/social/server";
import { getHashtags, getMentions, isDocumentId, validatePost } from "@/lib/social/validation";

export async function PATCH(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to edit a post.");
    const { postId } = await params;
    if (!isDocumentId(postId)) throw new AuthorizationError(400, "INVALID_POST", "The post ID is invalid.");
    const body = await readJsonBody(request);
    const validation = validatePost(body);
    if (validation.error) throw new AuthorizationError(400, "INVALID_POST", validation.error);

    const postRef = actor.db.collection(collections.posts).doc(postId);
    const snapshot = await postRef.get();
    if (!snapshot.exists || snapshot.data().authorId !== actor.id) {
      throw new AuthorizationError(404, "POST_NOT_FOUND", "This post could not be found on your profile.");
    }
    if (snapshot.data().type === "repost") {
      throw new AuthorizationError(400, "REPOST_READ_ONLY", "A repost cannot be edited.");
    }
    const updates = { ...validation.value };
    let attachedMedia = null;
    if (validation.value.media === null) {
      delete updates.media;
    } else {
      attachedMedia = await resolveSocialMediaUploads(actor, validation.value.media);
      updates.media = attachedMedia;
    }
    await postRef.update({
      ...updates,
      hashtags: getHashtags(validation.value.text),
      mentions: getMentions(validation.value.text),
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (attachedMedia) {
      await markSocialMediaAttached(actor, attachedMedia, postId);
      const retainedPaths = new Set(attachedMedia.map((item) => item.objectPath));
      await deleteSocialMediaForPost(actor, (snapshot.data().media || []).filter((item) => !retainedPaths.has(item.objectPath)), postId);
    }
    return Response.json({ post: serializePost(await postRef.get(), actor.profile) });
  } catch (error) {
    return authorizationErrorResponse(error, "Your post could not be updated.");
  }
}

export async function DELETE(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to remove a post.");
    const { postId } = await params;
    if (!isDocumentId(postId)) throw new AuthorizationError(400, "INVALID_POST", "The post ID is invalid.");
    const postRef = actor.db.collection(collections.posts).doc(postId);
    const snapshot = await postRef.get();
    if (!snapshot.exists || snapshot.data().authorId !== actor.id) {
      throw new AuthorizationError(404, "POST_NOT_FOUND", "This post could not be found on your profile.");
    }
    await postRef.update({ status: "removed", visibility: "private", updatedAt: FieldValue.serverTimestamp() });
    await deleteSocialMediaForPost(actor, snapshot.data().media || [], postId);
    return Response.json({ removed: true });
  } catch (error) {
    return authorizationErrorResponse(error, "Your post could not be removed.");
  }
}
