import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { requireRecruiter, serializeApplication } from "@/lib/recruitment/server";
import { validateApplication } from "@/lib/recruitment/validation";
import { isDocumentId } from "@/lib/social/validation";

function applicationId(studentId, jobId) {
  return createHash("sha256").update(`${studentId}:${jobId}`).digest("hex");
}

export async function GET(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    requireRecruiter(actor);
    const { jobId } = await params;
    if (!isDocumentId(jobId)) throw new AuthorizationError(400, "INVALID_JOB", "The opportunity ID is invalid.");
    const job = await actor.db.collection(collections.jobs).doc(jobId).get();
    if (!job.exists || job.data().ownerId !== actor.id) {
      throw new AuthorizationError(404, "JOB_NOT_FOUND", "This opportunity is not available to your account.");
    }
    const result = await actor.db.collection(collections.applications)
      .where("jobId", "==", jobId)
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();
    return Response.json({ applications: result.docs.map((doc) => serializeApplication(doc.id, doc.data())) });
  } catch (error) {
    return authorizationErrorResponse(error, "Applications could not be loaded.");
  }
}

export async function POST(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to apply for this opportunity.");
    const { jobId } = await params;
    if (!isDocumentId(jobId)) throw new AuthorizationError(400, "INVALID_JOB", "The opportunity ID is invalid.");
    const body = await readJsonBody(request);
    const validation = validateApplication(body);
    if (validation.error) throw new AuthorizationError(400, "INVALID_APPLICATION", validation.error);

    const jobRef = actor.db.collection(collections.jobs).doc(jobId);
    const id = applicationId(actor.id, jobId);
    const applicationRef = actor.db.collection(collections.applications).doc(id);
    const result = await actor.db.runTransaction(async (transaction) => {
      const [job, existing] = await Promise.all([transaction.get(jobRef), transaction.get(applicationRef)]);
      if (!job.exists || job.data().status !== "open") {
        throw new AuthorizationError(404, "JOB_NOT_FOUND", "This opportunity is no longer open.");
      }
      if (job.data().ownerId === actor.id) {
        throw new AuthorizationError(400, "SELF_APPLICATION", "You cannot apply to your own opportunity.");
      }
      if (existing.exists) return { duplicate: true, snapshot: existing };
      const profile = actor.profile;
      const now = FieldValue.serverTimestamp();
      transaction.create(applicationRef, {
        jobId,
        studentId: actor.id,
        applicantSnapshot: {
          name: profile.name,
          username: profile.username,
          headline: profile.headline,
          university: profile.university,
          department: profile.department,
          skills: profile.skills.slice(0, 20),
        },
        proposal: validation.value.proposal,
        status: "submitted",
        createdAt: now,
        updatedAt: now,
      });
      return { duplicate: false, snapshot: null };
    });
    if (result.duplicate) throw new AuthorizationError(409, "ALREADY_APPLIED", "You have already applied to this opportunity.");
    const saved = await applicationRef.get();
    return Response.json({ application: serializeApplication(saved.id, saved.data()) }, { status: 201 });
  } catch (error) {
    return authorizationErrorResponse(error, "Your application could not be submitted.");
  }
}
