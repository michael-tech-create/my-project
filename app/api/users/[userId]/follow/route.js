import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { createNotification } from "@/lib/notifications/server";
import { isDocumentId } from "@/lib/social/validation";

export async function POST(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to follow members.");
    const { userId } = await params;
    if (!isDocumentId(userId) || userId === actor.id) {
      throw new AuthorizationError(400, "INVALID_TARGET", "Choose another member to follow.");
    }
    const targetRef = actor.db.collection(collections.users).doc(userId);
    const followerRef = actor.db.collection(collections.users).doc(actor.id);
    const followRef = actor.db.collection(collections.follows).doc(`${actor.id}_${userId}`);
    const result = await actor.db.runTransaction(async (transaction) => {
      const [targetSnapshot, followerSnapshot, followSnapshot] = await Promise.all([
        transaction.get(targetRef), transaction.get(followerRef), transaction.get(followRef),
      ]);
      if (!targetSnapshot.exists || !followerSnapshot.exists || targetSnapshot.data().accountStatus === "suspended") {
        throw new AuthorizationError(404, "MEMBER_NOT_FOUND", "This member is unavailable.");
      }
      if (followSnapshot.exists) return { following: true, changed: false };
      transaction.create(followRef, {
        followerId: actor.id,
        followingId: userId,
        createdAt: FieldValue.serverTimestamp(),
      });
      transaction.update(targetRef, {
        followersCount: Math.max(0, Number(targetSnapshot.data().followersCount) || 0) + 1,
        updatedAt: FieldValue.serverTimestamp(),
      });
      transaction.update(followerRef, {
        followingCount: Math.max(0, Number(followerSnapshot.data().followingCount) || 0) + 1,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return { following: true, changed: true };
    });
    if (result.changed) {
      const href = actor.profile.username ? `/u/${encodeURIComponent(actor.profile.username)}` : "/feed";
      await createNotification(actor.db, userId, "follow", `${actor.profile.name || "A member"} started following you.`, href);
    }
    return Response.json(result);
  } catch (error) {
    return authorizationErrorResponse(error, "The follow could not be saved.");
  }
}

export async function DELETE(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to manage follows.");
    const { userId } = await params;
    if (!isDocumentId(userId) || userId === actor.id) {
      throw new AuthorizationError(400, "INVALID_TARGET", "The member ID is invalid.");
    }
    const targetRef = actor.db.collection(collections.users).doc(userId);
    const followerRef = actor.db.collection(collections.users).doc(actor.id);
    const followRef = actor.db.collection(collections.follows).doc(`${actor.id}_${userId}`);
    const result = await actor.db.runTransaction(async (transaction) => {
      const [targetSnapshot, followerSnapshot, followSnapshot] = await Promise.all([
        transaction.get(targetRef), transaction.get(followerRef), transaction.get(followRef),
      ]);
      if (!followSnapshot.exists) return { following: false, changed: false };
      transaction.delete(followRef);
      if (targetSnapshot.exists) {
        transaction.update(targetRef, {
          followersCount: Math.max(0, (Number(targetSnapshot.data().followersCount) || 0) - 1),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      if (followerSnapshot.exists) {
        transaction.update(followerRef, {
          followingCount: Math.max(0, (Number(followerSnapshot.data().followingCount) || 0) - 1),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      return { following: false, changed: true };
    });
    return Response.json(result);
  } catch (error) {
    return authorizationErrorResponse(error, "The follow could not be removed.");
  }
}
