import { createHash } from "node:crypto";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { requireRecruiter } from "@/lib/recruitment/server";
import { isDocumentId } from "@/lib/social/validation";

export async function DELETE(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    requireRecruiter(actor);
    const { studentId } = await params;
    if (!isDocumentId(studentId)) throw new AuthorizationError(400, "INVALID_CANDIDATE", "The student ID is invalid.");
    const ref = actor.db.collection(collections.shortlists)
      .doc(createHash("sha256").update(`${actor.id}:${studentId}`).digest("hex"));
    const snapshot = await ref.get();
    if (snapshot.exists && snapshot.data().recruiterId !== actor.id) {
      throw new AuthorizationError(403, "SHORTLIST_FORBIDDEN", "You cannot change another recruiter's shortlist.");
    }
    if (snapshot.exists) await ref.delete();
    return Response.json({ saved: false });
  } catch (error) {
    return authorizationErrorResponse(error, "The candidate could not be removed from your shortlist.");
  }
}
