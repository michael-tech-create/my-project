import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { createNotification } from "@/lib/notifications/server";
import { requireRecruiter, serializeApplication } from "@/lib/recruitment/server";
import { isApplicationStatus } from "@/lib/recruitment/validation";
import { isDocumentId } from "@/lib/social/validation";

const recruiterTransitions = {
  submitted: new Set(["under_review", "shortlisted", "rejected"]),
  under_review: new Set(["shortlisted", "accepted", "rejected"]),
  shortlisted: new Set(["accepted", "rejected"]),
  interview_scheduled: new Set(["accepted", "rejected"]),
};

export async function PATCH(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to update an application.");
    const { applicationId } = await params;
    if (!isDocumentId(applicationId)) throw new AuthorizationError(400, "INVALID_APPLICATION", "The application ID is invalid.");
    const body = await readJsonBody(request);
    if (!isApplicationStatus(body.status)) throw new AuthorizationError(400, "INVALID_STATUS", "Choose a valid application status.");

    const ref = actor.db.collection(collections.applications).doc(applicationId);
    const application = await ref.get();
    if (!application.exists) throw new AuthorizationError(404, "APPLICATION_NOT_FOUND", "Application not found.");
    const data = application.data();
    let allowed = false;
    if (actor.id === data.studentId) {
      allowed = body.status === "withdrawn" && !["accepted", "rejected", "withdrawn"].includes(data.status);
    } else {
      requireRecruiter(actor);
      const job = await actor.db.collection(collections.jobs).doc(data.jobId).get();
      if (!job.exists || job.data().ownerId !== actor.id) {
        throw new AuthorizationError(403, "APPLICATION_FORBIDDEN", "You can manage applications only for your own opportunities.");
      }
      allowed = recruiterTransitions[data.status]?.has(body.status) === true;
    }
    if (!allowed) throw new AuthorizationError(409, "INVALID_TRANSITION", "That application status change is not allowed.");

    await ref.update({ status: body.status, updatedAt: FieldValue.serverTimestamp() });
    if (actor.id !== data.studentId) {
      const statusLabel = body.status.replaceAll("_", " ");
      await createNotification(actor.db, data.studentId, "application_update", `Your application status changed to ${statusLabel}.`, "/dashboard/applications");
    }
    return Response.json({ application: serializeApplication(applicationId, { ...data, status: body.status }) });
  } catch (error) {
    return authorizationErrorResponse(error, "The application could not be updated.");
  }
}
