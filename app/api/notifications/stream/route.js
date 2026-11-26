import { getAuthenticatedActor, authorizationErrorResponse, AuthorizationError } from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { serializeNotification } from "@/lib/notifications/server";

export const runtime = "nodejs";

export async function GET() {
  let actor;
  try {
    actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to stream notifications.");
  } catch (error) {
    return authorizationErrorResponse(error, "Notification stream is unavailable.");
  }

  const encoder = new TextEncoder();
  let unsubscribe = () => {};
  let heartbeat;
  let closed = false;
  const stream = new ReadableStream({
    start(controller) {
      function send(payload, event = "") {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`${event ? `event: ${event}\n` : ""}data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          closed = true;
        }
      }
      const query = actor.db.collection(collections.notifications)
        .where("recipientId", "==", actor.id)
        .orderBy("createdAt", "desc")
        .limit(30);
      unsubscribe = query.onSnapshot((snapshot) => {
        const notifications = snapshot.docs.map(serializeNotification);
        actor.db.collection(collections.notifications)
          .where("recipientId", "==", actor.id)
          .where("readAt", "==", null)
          .count()
          .get()
          .then((countSnapshot) => send({ notifications, unreadCount: countSnapshot.data().count }))
          .catch((error) => {
            console.error("Notification unread count could not be loaded.", error);
            send({ notifications, unreadCount: snapshot.docs.filter((doc) => !doc.data().readAt).length });
          });
      }, (error) => {
        console.error("Notification stream listener failed.", error);
        send({ error: "Notifications are temporarily unavailable." }, "error");
      });
      heartbeat = setInterval(() => {
        if (!closed) {
          try { controller.enqueue(encoder.encode(": keep-alive\n\n")); } catch { closed = true; }
        }
      }, 25000);
    },
    cancel() {
      closed = true;
      unsubscribe();
      if (heartbeat) clearInterval(heartbeat);
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
