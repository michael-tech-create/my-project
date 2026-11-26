import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { serializeNotification } from "@/lib/notifications/server";
import { isDocumentId } from "@/lib/social/validation";

export async function GET(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to view notifications.");
    const url = new URL(request.url);
    const requestedLimit = Number.parseInt(url.searchParams.get("limit") || "30", 10);
    const limit = Number.isFinite(requestedLimit) ? Math.min(50, Math.max(5, requestedLimit)) : 30;
    let query = actor.db.collection(collections.notifications)
      .where("recipientId", "==", actor.id)
      .orderBy("createdAt", "desc");
    const cursor = url.searchParams.get("cursor");
    if (cursor) {
      if (!isDocumentId(cursor)) throw new AuthorizationError(400, "INVALID_CURSOR", "The notifications cursor is invalid.");
      const cursorSnapshot = await actor.db.collection(collections.notifications).doc(cursor).get();
      if (!cursorSnapshot.exists || cursorSnapshot.data().recipientId !== actor.id) {
        throw new AuthorizationError(400, "INVALID_CURSOR", "The notifications cursor has expired.");
      }
      query = query.startAfter(cursorSnapshot);
    }
    const result = await query.limit(limit + 1).get();
    const unreadCount = await actor.db.collection(collections.notifications)
      .where("recipientId", "==", actor.id)
      .where("readAt", "==", null)
      .count()
      .get();
    const hasMore = result.docs.length > limit;
    const docs = hasMore ? result.docs.slice(0, limit) : result.docs;
    return Response.json({
      notifications: docs.map(serializeNotification),
      unreadCount: unreadCount.data().count,
      nextCursor: hasMore ? docs.at(-1)?.id || null : null,
      hasMore,
    });
  } catch (error) {
    return authorizationErrorResponse(error, "Notifications could not be loaded.");
  }
}

export async function PATCH(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to update notifications.");
    const body = await readJsonBody(request);
    if (body.all === true) {
      let count = 0;
      let remaining = true;
      while (remaining) {
        const result = await actor.db.collection(collections.notifications)
          .where("recipientId", "==", actor.id)
          .where("readAt", "==", null)
          .limit(450)
          .get();
        if (result.empty) break;
        const batch = actor.db.batch();
        result.docs.forEach((doc) => batch.update(doc.ref, { readAt: FieldValue.serverTimestamp() }));
        await batch.commit();
        count += result.size;
        remaining = result.size === 450;
      }
      return Response.json({ updated: count });
    }
    if (!isDocumentId(body.notificationId)) throw new AuthorizationError(400, "INVALID_NOTIFICATION", "Choose a valid notification.");
    const ref = actor.db.collection(collections.notifications).doc(body.notificationId);
    const snapshot = await ref.get();
    if (!snapshot.exists || snapshot.data().recipientId !== actor.id) {
      throw new AuthorizationError(404, "NOTIFICATION_NOT_FOUND", "This notification is not available to your account.");
    }
    await ref.update({ readAt: FieldValue.serverTimestamp() });
    return Response.json({ read: true });
  } catch (error) {
    return authorizationErrorResponse(error, "Notification status could not be updated.");
  }
}
