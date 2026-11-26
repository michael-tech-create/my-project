import { FieldValue, Timestamp } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { createNotification } from "@/lib/notifications/server";
import { requireRecruiter, serializeInterview } from "@/lib/recruitment/server";
import { validateInterview } from "@/lib/recruitment/validation";
import { isDocumentId } from "@/lib/social/validation";

export async function GET(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to view interview details.");
    const { applicationId } = await params;
    if (!isDocumentId(applicationId)) throw new AuthorizationError(400, "INVALID_APPLICATION", "The application ID is invalid.");
    const application = await actor.db.collection(collections.applications).doc(applicationId).get();
    if (!application.exists) throw new AuthorizationError(404, "APPLICATION_NOT_FOUND", "Application not found.");
    const data = application.data();
    const recruiter = actor.profile.capabilities.recruiter === true;
    if (data.studentId !== actor.id && !recruiter) {
      throw new AuthorizationError(403, "INTERVIEW_FORBIDDEN", "You cannot view this interview.");
    }
    if (data.studentId !== actor.id) {
      const job = await actor.db.collection(collections.jobs).doc(data.jobId).get();
      if (!job.exists || job.data().ownerId !== actor.id) {
        throw new AuthorizationError(403, "INTERVIEW_FORBIDDEN", "You cannot view this interview.");
      }
    }
    const result = await actor.db.collection(collections.interviews)
      .where("applicationId", "==", applicationId)
      .orderBy("scheduledAt", "asc")
      .limit(20)
      .get();
    return Response.json({ interviews: result.docs.map((doc) => serializeInterview(doc.id, doc.data())) });
  } catch (error) {
    return authorizationErrorResponse(error, "Interview details could not be loaded.");
  }
}

export async function POST(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    requireRecruiter(actor);
    const { applicationId } = await params;
    if (!isDocumentId(applicationId)) throw new AuthorizationError(400, "INVALID_APPLICATION", "The application ID is invalid.");
    const body = await readJsonBody(request);
    const validation = validateInterview(body);
    if (validation.error) throw new AuthorizationError(400, "INVALID_INTERVIEW", validation.error);

    const applicationRef = actor.db.collection(collections.applications).doc(applicationId);
    const interviewRef = actor.db.collection(collections.interviews).doc();
    let studentId = "";
    await actor.db.runTransaction(async (transaction) => {
      const application = await transaction.get(applicationRef);
      if (!application.exists) throw new AuthorizationError(404, "APPLICATION_NOT_FOUND", "Application not found.");
      const applicationData = application.data();
      studentId = applicationData.studentId;
      const jobRef = actor.db.collection(collections.jobs).doc(applicationData.jobId);
      const job = await transaction.get(jobRef);
      if (!job.exists || job.data().ownerId !== actor.id) {
        throw new AuthorizationError(403, "APPLICATION_FORBIDDEN", "You can schedule interviews only for your own opportunities.");
      }
      if (["accepted", "rejected", "withdrawn"].includes(applicationData.status)) {
        throw new AuthorizationError(409, "APPLICATION_CLOSED", "This application is closed and cannot be scheduled.");
      }
      const data = {
        jobId: applicationData.jobId,
        applicationId,
        studentId: applicationData.studentId,
        recruiterId: actor.id,
        participantIds: [actor.id, applicationData.studentId],
        scheduledAt: Timestamp.fromDate(validation.value.scheduledAt),
        meetingType: validation.value.meetingType,
        location: validation.value.location,
        note: validation.value.note,
        status: "scheduled",
        createdAt: FieldValue.serverTimestamp(),
      };
      transaction.create(interviewRef, data);
      transaction.update(applicationRef, {
        status: "interview_scheduled",
        updatedAt: FieldValue.serverTimestamp(),
      });
      return data;
    });
    const savedInterview = await interviewRef.get();
    await createNotification(actor.db, studentId, "interview", "You have a new interview invitation.", "/dashboard/applications");
    return Response.json({ interview: serializeInterview(savedInterview.id, savedInterview.data()) }, { status: 201 });
  } catch (error) {
    return authorizationErrorResponse(error, "The interview could not be scheduled.");
  }
}
