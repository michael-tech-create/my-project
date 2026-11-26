import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { createLiveKitToken, deleteLiveKitRoom, getLiveKitSetupStatus } from "@/lib/calls/livekit";
import { assertNoParticipantBlocks } from "@/lib/communication/server";
import { isDocumentId } from "@/lib/social/validation";

export async function POST(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to join a call.");
    const { callId } = await params;
    if (!isDocumentId(callId)) throw new AuthorizationError(400, "INVALID_CALL", "The call ID is invalid.");
    const setup = getLiveKitSetupStatus();
    if (!setup.ready) throw new AuthorizationError(503, "LIVEKIT_UNAVAILABLE", `Calling is not configured. Set ${setup.missing.join(", ")} in .env.local.`);
    const ref = actor.db.collection(collections.calls).doc(callId);
    const snapshot = await ref.get();
    if (!snapshot.exists || !snapshot.data().participantIds?.includes(actor.id)) {
      throw new AuthorizationError(404, "CALL_NOT_FOUND", "This call is not available to your account.");
    }
    const call = snapshot.data();
    if (["ended", "missed"].includes(call.status)) throw new AuthorizationError(410, "CALL_ENDED", "This call has ended.");
    if (call.initiatorId !== actor.id && !(call.acceptedBy || []).includes(actor.id)) {
      throw new AuthorizationError(409, "CALL_NOT_ACCEPTED", "Accept the incoming call before joining.");
    }
    if (call.expiresAt?.toMillis?.() < Date.now() && call.status === "ringing") {
      await ref.update({ status: "missed", endedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
      await deleteLiveKitRoom(call.roomName);
      throw new AuthorizationError(410, "CALL_EXPIRED", "This call invitation has expired.");
    }
    const reader = { get: (documentRef) => documentRef.get() };
    await assertNoParticipantBlocks(reader, actor.db, actor.id, call.participantIds || []);
    const token = await createLiveKitToken(actor, call.roomName);
    return Response.json({ token, url: process.env.LIVEKIT_URL, kind: call.kind, callId });
  } catch (error) {
    return authorizationErrorResponse(error, "A secure call token could not be created.");
  }
}
