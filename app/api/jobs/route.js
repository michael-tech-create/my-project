import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { companyOwnedBy, loadCompany, requireRecruiter, serializeJob } from "@/lib/recruitment/server";
import { validateJob } from "@/lib/recruitment/validation";
import { isDocumentId } from "@/lib/social/validation";
import { requireSocialDb } from "@/lib/social/server";

export async function GET(request) {
  try {
    const actor = await getAuthenticatedActor();
    const db = actor?.db || requireSocialDb();
    const url = new URL(request.url);
    const mine = url.searchParams.get("mine") === "true";
    const type = url.searchParams.get("type") || "";
    const search = (url.searchParams.get("q") || "").trim().toLowerCase().slice(0, 80);
    const cursor = url.searchParams.get("cursor");
    const requestedLimit = Number.parseInt(url.searchParams.get("limit") || "20", 10);
    const limit = Number.isFinite(requestedLimit) ? Math.min(30, Math.max(5, requestedLimit)) : 20;
    if (mine) requireRecruiter(actor);

    let query = db.collection(collections.jobs)
      .where(mine ? "ownerId" : "status", "==", mine ? actor.id : "open")
      .orderBy("createdAt", "desc");
    if (cursor) {
      if (!isDocumentId(cursor)) throw new AuthorizationError(400, "INVALID_CURSOR", "The opportunities cursor is invalid.");
      const cursorSnapshot = await db.collection(collections.jobs).doc(cursor).get();
      if (!cursorSnapshot.exists || (!mine && cursorSnapshot.data().status !== "open") || (mine && cursorSnapshot.data().ownerId !== actor.id)) {
        throw new AuthorizationError(400, "INVALID_CURSOR", "The opportunities cursor has expired.");
      }
      query = query.startAfter(cursorSnapshot);
    }
    const filtered = Boolean(search || type);
    const result = await query.limit(filtered ? 100 : limit + 1).get();
    const hasMore = filtered ? result.docs.length === 100 : result.docs.length > limit;
    const pageDocs = filtered || !hasMore ? result.docs : result.docs.slice(0, limit);
    const matchingDocs = pageDocs.filter((doc) => {
      const data = doc.data();
      if (!mine && data.status !== "open") return false;
      if (type && data.type !== type) return false;
      if (search && !`${data.title || ""} ${data.description || ""} ${data.campus || ""} ${(data.skills || []).join(" ")}`.toLowerCase().includes(search)) return false;
      return true;
    });
    const companies = new Map();
    await Promise.all([...new Set(matchingDocs.map((doc) => doc.data().companyId).filter(Boolean))].map(async (companyId) => {
      companies.set(companyId, await loadCompany(db, companyId));
    }));
    const visible = matchingDocs.slice(0, limit);
    const moreAvailable = hasMore || matchingDocs.length > limit;
    const nextCursor = moreAvailable
      ? ((filtered && matchingDocs.length >= limit ? matchingDocs[limit - 1]?.id : pageDocs.at(-1)?.id) || null)
      : null;
    return Response.json({
      jobs: visible.map((doc) => serializeJob(doc.id, doc.data(), companies.get(doc.data().companyId))),
      nextCursor,
      hasMore: moreAvailable,
    });
  } catch (error) {
    return authorizationErrorResponse(error, "Opportunities could not be loaded.");
  }
}

export async function POST(request) {
  try {
    const actor = await getAuthenticatedActor();
    requireRecruiter(actor);
    const body = await readJsonBody(request);
    const validation = validateJob(body);
    if (validation.error) throw new AuthorizationError(400, "INVALID_JOB", validation.error);
    if (!isDocumentId(body.companyId)) throw new AuthorizationError(400, "INVALID_COMPANY", "Choose a company profile for this listing.");
    const companySnapshot = await actor.db.collection(collections.companies).doc(body.companyId).get();
    if (!companySnapshot.exists || !companyOwnedBy(companySnapshot.data(), actor.id)) {
      throw new AuthorizationError(403, "COMPANY_FORBIDDEN", "You can publish opportunities only for your company profile.");
    }

    const ref = actor.db.collection(collections.jobs).doc();
    const now = FieldValue.serverTimestamp();
    const data = {
      ...validation.value,
      companyId: companySnapshot.id,
      ownerId: actor.id,
      status: "open",
      createdAt: now,
      updatedAt: now,
    };
    await ref.create(data);
    return Response.json({ job: serializeJob(ref.id, data, { id: companySnapshot.id, data: companySnapshot.data() }) }, { status: 201 });
  } catch (error) {
    return authorizationErrorResponse(error, "The opportunity could not be published.");
  }
}
