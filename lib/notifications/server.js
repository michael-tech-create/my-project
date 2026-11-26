import { FieldValue } from "firebase-admin/firestore";
import { collections } from "@/lib/db/collections";
import { timestampToIso } from "@/lib/social/validation";

const TYPES = new Set([
  "like",
  "comment",
  "follow",
  "message",
  "application_update",
  "interview",
  "incoming_call",
  "call_update",
  "platform_announcement",
]);

export async function createNotification(db, recipientId, type, message, href = "/notifications") {
  if (!recipientId || !TYPES.has(type)) return;
  const safeHref = typeof href === "string" && href.startsWith("/") && !href.startsWith("//") ? href.slice(0, 500) : "/notifications";
  try {
    await db.collection(collections.notifications).add({
      recipientId,
      type,
      message: String(message || "You have a new update.").trim().slice(0, 180),
      href: safeHref,
      readAt: null,
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (error) {
    console.error("Notification could not be saved.", error);
  }
}

export function serializeNotification(snapshot) {
  const data = snapshot.data() || {};
  return {
    id: snapshot.id,
    type: TYPES.has(data.type) ? data.type : "platform_announcement",
    message: typeof data.message === "string" ? data.message : "You have a new update.",
    href: typeof data.href === "string" && data.href.startsWith("/") && !data.href.startsWith("//") ? data.href : "/notifications",
    read: Boolean(data.readAt),
    createdAt: timestampToIso(data.createdAt),
  };
}
