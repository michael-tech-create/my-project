import { createHash } from "node:crypto";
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
import { requireSocialDb } from "@/lib/social/server";

export async function GET(request) {
  try {
    const actor = await getAuthenticatedActor();
    const db = actor?.db || requireSocialDb();
    const url = new URL(request.url);
    if (url.searchParams.get("mine") === "true") {
      requireRecruiter(actor);
      const result = await db.collection(collections.companies)
        .where("ownerIds", "array-contains", actor.id)
        .limit(10)
        .get();
      return Response.json({ companies: result.docs.map((doc) => serializeCompany(doc.id, doc.data())) });
    }

    const result = await db.collection(collections.companies).orderBy("createdAt", "desc").limit(30).get();
    return Response.json({
      companies: result.docs
        .filter((doc) => doc.data().status !== "removed")
        .map((doc) => serializeCompany(doc.id, doc.data())),
    });
  } catch (error) {
    return authorizationErrorResponse(error, "Company profiles could not be loaded.");
  }
}

export async function POST(request) {
  try {
    const actor = await getAuthenticatedActor();
    requireRecruiter(actor);
    const body = await readJsonBody(request);
    const validation = validateCompany(body);
    if (validation.error) throw new AuthorizationError(400, "INVALID_COMPANY", validation.error);
    const companyId = createHash("sha256").update(actor.id).digest("hex");
    const ref = actor.db.collection(collections.companies).doc(companyId);
    const now = FieldValue.serverTimestamp();
    const data = {
      ...validation.value,
      ownerIds: [actor.id],
      verificationStatus: "unverified",
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    await actor.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(ref);
      if (existing.exists) {
        throw new AuthorizationError(409, "COMPANY_EXISTS", "You already have a company profile. Edit that profile to continue.");
      }
      transaction.create(ref, data);
    });
    return Response.json({ company: serializeCompany(ref.id, data) }, { status: 201 });
  } catch (error) {
    return authorizationErrorResponse(error, "The company profile could not be saved.");
  }
}
