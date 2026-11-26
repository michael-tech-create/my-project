import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { requireRecruiter, serializeCompany } from "@/lib/recruitment/server";
import { validateCompany } from "@/lib/recruitment/validation";
import { isDocumentId } from "@/lib/social/validation";
import { requireSocialDb } from "@/lib/social/server";

export async function GET(_request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    const db = actor?.db || requireSocialDb();
    const { companyId } = await params;
    if (!isDocumentId(companyId)) throw new AuthorizationError(404, "COMPANY_NOT_FOUND", "Company profile not found.");
    const snapshot = await db.collection(collections.companies).doc(companyId).get();
    if (!snapshot.exists || snapshot.data().status === "removed") {
      throw new AuthorizationError(404, "COMPANY_NOT_FOUND", "Company profile not found.");
    }
    return Response.json({ company: serializeCompany(snapshot.id, snapshot.data()) });
  } catch (error) {
    return authorizationErrorResponse(error, "Company profile could not be loaded.");
  }
}

export async function PATCH(request, { params }) {
  try {
    const actor = await getAuthenticatedActor();
    requireRecruiter(actor);
    const { companyId } = await params;
    if (!isDocumentId(companyId)) throw new AuthorizationError(400, "INVALID_COMPANY", "The company ID is invalid.");
    const body = await readJsonBody(request);
    const validation = validateCompany(body);
    if (validation.error) throw new AuthorizationError(400, "INVALID_COMPANY", validation.error);
    const ref = actor.db.collection(collections.companies).doc(companyId);
    const snapshot = await ref.get();
    if (!snapshot.exists || !Array.isArray(snapshot.data().ownerIds) || !snapshot.data().ownerIds.includes(actor.id)) {
      throw new AuthorizationError(404, "COMPANY_NOT_FOUND", "This company profile is not available to your account.");
    }
    await ref.update({ ...validation.value, updatedAt: FieldValue.serverTimestamp() });
    return Response.json({ company: serializeCompany(ref.id, { ...snapshot.data(), ...validation.value }) });
  } catch (error) {
    return authorizationErrorResponse(error, "The company profile could not be updated.");
  }
}
