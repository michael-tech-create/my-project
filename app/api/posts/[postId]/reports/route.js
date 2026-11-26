import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { validateReportReason } from "@/lib/social/validation";

export async function POST(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to report content.");
    const { postId } = await params;
    if (!postId || postId.includes("/")) throw new AuthorizationError(400, "INVALID_POST", "The post ID is invalid.");
    const body = await readJsonBody(request);
    const reason = validateReportReason(body.reason);
    if (!reason) throw new AuthorizationError(400, "INVALID_REASON", "Choose a report reason.");
    const postRef = actor.db.collection(collections.posts).doc(postId);
    const postSnapshot = await postRef.get();
    if (!postSnapshot.exists || postSnapshot.data().visibility !== "public" || postSnapshot.data().status === "removed") {
      throw new AuthorizationError(404, "POST_NOT_FOUND", "This post is unavailable.");
    }
    const reportId = createHash("sha256").update(`${actor.id}:post:${postId}`).digest("hex");
    const reportRef = actor.db.collection(collections.reports).doc(reportId);
    const result = await actor.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(reportRef);
      if (existing.exists) return { reported: true, alreadyReported: true };
      transaction.create(reportRef, {
        reporterId: actor.id,
        targetType: "post",
        targetId: postId,
        reason,
        status: "open",
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return { reported: true };
    });
    return Response.json(result, { status: result.alreadyReported ? 200 : 201 });
  } catch (error) {
    return authorizationErrorResponse(error, "The report could not be submitted.");
  }
}
