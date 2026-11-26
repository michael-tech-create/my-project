import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { loadCompany, requireRecruiter, serializeJob } from "@/lib/recruitment/server";
import { isJobStatus, validateJob } from "@/lib/recruitment/validation";
import { isDocumentId } from "@/lib/social/validation";
import { requireSocialDb } from "@/lib/social/server";

export async function GET(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    const db = actor?.db || requireSocialDb();
    const { jobId } = await params;
    if (!isDocumentId(jobId)) throw new AuthorizationError(404, "JOB_NOT_FOUND", "Opportunity not found.");
    const snapshot = await db.collection(collections.jobs).doc(jobId).get();
    if (!snapshot.exists) throw new AuthorizationError(404, "JOB_NOT_FOUND", "Opportunity not found.");
    const data = snapshot.data();
    const recruiterOwner = actor?.id === data.ownerId && actor.profile.capabilities.recruiter === true;
    if (data.status !== "open" && !recruiterOwner) throw new AuthorizationError(404, "JOB_NOT_FOUND", "Opportunity not found.");
    const company = await loadCompany(db, data.companyId);
    return Response.json({ job: serializeJob(snapshot.id, data, company) });
  } catch (error) {
    return authorizationErrorResponse(error, "Opportunity could not be loaded.");
  }
}

export async function PATCH(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    requireRecruiter(actor);
    const { jobId } = await params;
    if (!isDocumentId(jobId)) throw new AuthorizationError(400, "INVALID_JOB", "The opportunity ID is invalid.");
    const body = await readJsonBody(request);
    const ref = actor.db.collection(collections.jobs).doc(jobId);
    const snapshot = await ref.get();
    if (!snapshot.exists || snapshot.data().ownerId !== actor.id) {
      throw new AuthorizationError(404, "JOB_NOT_FOUND", "This opportunity is not available to your account.");
    }
    let updates = {};
    if (Object.hasOwn(body, "title") || Object.hasOwn(body, "description") || Object.hasOwn(body, "type")) {
      const validation = validateJob(body);
      if (validation.error) throw new AuthorizationError(400, "INVALID_JOB", validation.error);
      updates = validation.value;
    }
    if (body.status !== undefined) {
      if (!isJobStatus(body.status)) throw new AuthorizationError(400, "INVALID_STATUS", "Choose open, paused, or closed.");
      updates.status = body.status;
    }
    if (!Object.keys(updates).length) throw new AuthorizationError(400, "EMPTY_UPDATE", "Add a valid opportunity change.");
    await ref.update({ ...updates, updatedAt: FieldValue.serverTimestamp() });
    const company = await loadCompany(actor.db, snapshot.data().companyId);
    return Response.json({ job: serializeJob(snapshot.id, { ...snapshot.data(), ...updates }, company) });
  } catch (error) {
    return authorizationErrorResponse(error, "The opportunity could not be updated.");
  }
}

export async function DELETE(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    requireRecruiter(actor);
    const { jobId } = await params;
    if (!isDocumentId(jobId)) throw new AuthorizationError(400, "INVALID_JOB", "The opportunity ID is invalid.");
    const ref = actor.db.collection(collections.jobs).doc(jobId);
    const snapshot = await ref.get();
    if (!snapshot.exists || snapshot.data().ownerId !== actor.id) {
      throw new AuthorizationError(404, "JOB_NOT_FOUND", "This opportunity is not available to your account.");
    }
    await ref.update({ status: "closed", updatedAt: FieldValue.serverTimestamp() });
    return Response.json({ closed: true });
  } catch (error) {
    return authorizationErrorResponse(error, "The opportunity could not be closed.");
  }
}
