import { getAuthenticatedActor, authorizationErrorResponse, AuthorizationError } from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { isConversationParticipant, serializeMessage } from "@/lib/communication/server";
import { timestampToIso, isDocumentId } from "@/lib/social/validation";

export const runtime = "nodejs";

export async function GET(_request, { params }) {
  let actor;
  let conversationId;
  try {
    actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to open this message stream.");
    ({ conversationId } = await params);
    if (!isDocumentId(conversationId)) throw new AuthorizationError(400, "INVALID_CONVERSATION", "The conversation ID is invalid.");
    const conversation = await actor.db.collection(collections.conversations).doc(conversationId).get();
    if (!conversation.exists || !isConversationParticipant(conversation.data(), actor.id)) {
      throw new AuthorizationError(404, "CONVERSATION_NOT_FOUND", "This conversation is not available to your account.");
    }
  } catch (error) {
    return authorizationErrorResponse(error, "Message stream is unavailable.");
  }

  const encoder = new TextEncoder();
  let stopMessages = () => {};
  let stopTyping = () => {};
  let heartbeat;
  const stream = new ReadableStream({
    start(controller) {
      function send(event, payload) {
        try { controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`)); } catch { /* stream closed */ }
      }

      const conversationRef = actor.db.collection(collections.conversations).doc(conversationId);
      stopMessages = conversationRef.collection(collections.messages)
        .orderBy("createdAt", "desc")
        .limit(50)
        .onSnapshot((snapshot) => {
          send("messages", snapshot.docs.map(serializeMessage).reverse());
        }, (error) => {
          console.error("Conversation message stream failed.", error);
          send("error", { error: "Messages are temporarily unavailable." });
        });
      stopTyping = conversationRef.collection(collections.typing)
        .orderBy("updatedAt", "desc")
        .limit(20)
        .onSnapshot((snapshot) => {
          const active = snapshot.docs
            .filter((doc) => doc.id !== actor.id)
            .map((doc) => ({ userId: doc.id, updatedAt: timestampToIso(doc.data().updatedAt) }));
          send("typing", active);
        }, (error) => {
          console.error("Conversation typing stream failed.", error);
        });
      heartbeat = setInterval(() => {
        try { controller.enqueue(encoder.encode(": keep-alive\n\n")); } catch { /* stream closed */ }
      }, 25000);
    },
    cancel() {
      stopMessages();
      stopTyping();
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
