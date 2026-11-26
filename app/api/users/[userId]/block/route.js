import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { blockDocumentId } from "@/lib/communication/server";
import { isDocumentId } from "@/lib/social/validation";

async function validateTarget(actor, userId) {
  if (!isDocumentId(userId) || userId === actor.id) throw new AuthorizationError(400, "INVALID_TARGET", "Choose another member.");
  const target = await actor.db.collection(collections.users).doc(userId).get();
  if (!target.exists || target.data().accountStatus === "suspended") throw new AuthorizationError(404, "MEMBER_NOT_FOUND", "This member is unavailable.");
}

export async function GET(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to view block status.");
    const { userId } = await params;
    await validateTarget(actor, userId);
    const snapshot = await actor.db.collection(collections.blocks).doc(blockDocumentId(actor.id, userId)).get();
    return Response.json({ blocked: snapshot.exists && snapshot.data().blockerId === actor.id });
  } catch (error) {
    return authorizationErrorResponse(error, "Block status could not be loaded.");
  }
}

export async function POST(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to block a member.");
    const { userId } = await params;
    await validateTarget(actor, userId);
    await actor.db.collection(collections.blocks).doc(blockDocumentId(actor.id, userId)).set({
      blockerId: actor.id,
      blockedId: userId,
      createdAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return Response.json({ blocked: true });
  } catch (error) {
    return authorizationErrorResponse(error, "The member could not be blocked.");
  }
}

export async function DELETE(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to manage blocked members.");
    const { userId } = await params;
    await validateTarget(actor, userId);
    const ref = actor.db.collection(collections.blocks).doc(blockDocumentId(actor.id, userId));
    const snapshot = await ref.get();
    if (snapshot.exists && snapshot.data().blockerId === actor.id) await ref.delete();
    return Response.json({ blocked: false });
  } catch (error) {
    return authorizationErrorResponse(error, "The member could not be unblocked.");
  }
}
