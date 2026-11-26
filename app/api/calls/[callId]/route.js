import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { deleteLiveKitRoom } from "@/lib/calls/livekit";
import { createNotification } from "@/lib/notifications/server";
import { isDocumentId } from "@/lib/social/validation";

function serializeCall(id, data = {}) {
  return {
    id,
    conversationId: data.conversationId || "",
    kind: data.kind || "audio",
    initiatorId: data.initiatorId || "",
    participantIds: Array.isArray(data.participantIds) ? data.participantIds : [],
    participantProfiles: data.participantProfiles || {},
    acceptedBy: Array.isArray(data.acceptedBy) ? data.acceptedBy : [],
    rejectedBy: Array.isArray(data.rejectedBy) ? data.rejectedBy : [],
    status: data.status || "ringing",
    createdAt: data.createdAt?.toDate?.().toISOString?.() || null,
    expiresAt: data.expiresAt?.toDate?.().toISOString?.() || null,
  };
}

export async function GET(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to view call details.");
    const { callId } = await params;
    if (!isDocumentId(callId)) throw new AuthorizationError(400, "INVALID_CALL", "The call ID is invalid.");
    const snapshot = await actor.db.collection(collections.calls).doc(callId).get();
    if (!snapshot.exists || !snapshot.data().participantIds?.includes(actor.id)) {
      throw new AuthorizationError(404, "CALL_NOT_FOUND", "This call is not available to your account.");
    }
    if (snapshot.data().status === "ringing" && snapshot.data().expiresAt?.toMillis?.() < Date.now()) {
      await actor.db.collection(collections.calls).doc(snapshot.id).update({ status: "missed", endedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
      await deleteLiveKitRoom(snapshot.data().roomName);
      return Response.json({ call: serializeCall(snapshot.id, { ...snapshot.data(), status: "missed" }) });
    }
    return Response.json({ call: serializeCall(snapshot.id, snapshot.data()) });
  } catch (error) {
    return authorizationErrorResponse(error, "Call details could not be loaded.");
  }
}

export async function PATCH(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to update this call.");
    const { callId } = await params;
    if (!isDocumentId(callId)) throw new AuthorizationError(400, "INVALID_CALL", "The call ID is invalid.");
    const body = await readJsonBody(request);
    if (!["accept", "reject", "end"].includes(body.action)) throw new AuthorizationError(400, "INVALID_ACTION", "Choose accept, reject, or end.");
    const ref = actor.db.collection(collections.calls).doc(callId);
    const result = await actor.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists || !snapshot.data().participantIds?.includes(actor.id)) {
        throw new AuthorizationError(404, "CALL_NOT_FOUND", "This call is not available to your account.");
      }
      const data = snapshot.data();
      if (["ended", "missed"].includes(data.status)) return { data, changed: false };
      if (data.status === "ringing" && data.expiresAt?.toMillis?.() <= Date.now()) {
        transaction.update(ref, { status: "missed", endedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
        return { data: { ...data, status: "missed" }, changed: false, expired: true };
      }
      if (body.action === "accept") {
        if (data.initiatorId === actor.id) throw new AuthorizationError(400, "INVALID_ACTION", "The caller cannot accept their own call.");
        if ((data.acceptedBy || []).includes(actor.id)) return { data, changed: false };
        if (data.status !== "ringing") throw new AuthorizationError(409, "CALL_NOT_RINGING", "This call invitation is no longer waiting for an answer.");
        transaction.update(ref, { acceptedBy: FieldValue.arrayUnion(actor.id), status: "active", updatedAt: FieldValue.serverTimestamp() });
        return { data, changed: true };
      }
      if (body.action === "reject") {
        if (data.initiatorId === actor.id) throw new AuthorizationError(400, "INVALID_ACTION", "The caller can end the call instead.");
        if ((data.rejectedBy || []).includes(actor.id)) return { data, changed: false };
        if (data.status !== "ringing") throw new AuthorizationError(409, "CALL_NOT_RINGING", "This call invitation is no longer waiting for an answer.");
        const rejectedBy = [...new Set([...(data.rejectedBy || []), actor.id])];
        const invitees = data.participantIds.filter((id) => id !== data.initiatorId);
        const ended = invitees.every((id) => rejectedBy.includes(id));
        transaction.update(ref, {
          rejectedBy,
          status: ended ? "ended" : data.status,
          ...(ended ? { endedAt: FieldValue.serverTimestamp() } : {}),
          updatedAt: FieldValue.serverTimestamp(),
        });
        return { data, changed: true };
      }
      transaction.update(ref, { status: "ended", endedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
      return { data, changed: true };
    });

    if (result.expired) await deleteLiveKitRoom(result.data.roomName);

    if (result.changed && body.action === "accept") {
      await createNotification(actor.db, result.data.initiatorId, "call_update", `${actor.profile.name || "A member"} accepted your call.`, `/messages?conversation=${encodeURIComponent(result.data.conversationId)}&call=${encodeURIComponent(callId)}`);
    }
    if (result.changed && body.action === "reject") {
      await createNotification(actor.db, result.data.initiatorId, "call_update", `${actor.profile.name || "A member"} declined your call.`, `/messages?conversation=${encodeURIComponent(result.data.conversationId)}`);
    }
    if (result.changed && body.action === "end") {
      await Promise.all(result.data.participantIds.filter((id) => id !== actor.id).map((recipientId) =>
        createNotification(actor.db, recipientId, "call_update", `${actor.profile.name || "A participant"} ended the call.`, `/messages?conversation=${encodeURIComponent(result.data.conversationId)}`)
      ));
    }
    const saved = await ref.get();
    if (["ended", "missed"].includes(saved.data().status)) await deleteLiveKitRoom(saved.data().roomName);
    return Response.json({ call: serializeCall(saved.id, saved.data()) });
  } catch (error) {
    return authorizationErrorResponse(error, "The call could not be updated.");
  }
}
