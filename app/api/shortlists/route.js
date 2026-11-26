import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { withUserDefaults } from "@/lib/db/defaults";
import { companyOwnedBy, requireRecruiter } from "@/lib/recruitment/server";
import { isDocumentId, safeAuthor } from "@/lib/social/validation";

export async function GET() {
  try {
    const actor = await getAuthenticatedActor();
    requireRecruiter(actor);
    const result = await actor.db.collection(collections.shortlists)
      .where("recruiterId", "==", actor.id)
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();
    const profileSnapshots = result.empty ? [] : await actor.db.getAll(
      ...result.docs.map((doc) => actor.db.collection(collections.users).doc(doc.data().studentId))
    );
    const profiles = new Map(profileSnapshots.map((snapshot) => [
      snapshot.id,
      snapshot.exists ? withUserDefaults(snapshot.data()) : null,
    ]));
    return Response.json({
      candidates: result.docs.map((doc) => {
        const data = doc.data();
        const profile = profiles.get(data.studentId);
        return {
          id: data.studentId,
          companyId: data.companyId || "",
          notes: data.notes || "",
          createdAt: data.createdAt?.toDate?.().toISOString?.() || null,
          profile: profile?.accountStatus === "active" && profile.username
            ? {
                ...safeAuthor(data.studentId, profile),
                university: profile.university,
                department: profile.department,
                skills: profile.skills,
                availability: profile.availability,
              }
            : null,
        };
      }).filter((candidate) => candidate.profile),
    });
  } catch (error) {
    return authorizationErrorResponse(error, "Your shortlist could not be loaded.");
  }
}

export async function POST(request) {
  try {
    const actor = await getAuthenticatedActor();
    requireRecruiter(actor);
    const body = await readJsonBody(request);
    if (!isDocumentId(body.studentId) || body.studentId === actor.id) {
      throw new AuthorizationError(400, "INVALID_CANDIDATE", "Choose a different public student profile.");
    }
    const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : "";
    const companyId = body.companyId || "";
    if (companyId) {
      if (!isDocumentId(companyId)) throw new AuthorizationError(400, "INVALID_COMPANY", "The company ID is invalid.");
      const company = await actor.db.collection(collections.companies).doc(companyId).get();
      if (!company.exists || !companyOwnedBy(company.data(), actor.id)) {
        throw new AuthorizationError(403, "COMPANY_FORBIDDEN", "Choose one of your company profiles.");
      }
    }
    const profileRef = actor.db.collection(collections.users).doc(body.studentId);
    const shortlistRef = actor.db.collection(collections.shortlists)
      .doc(createHash("sha256").update(`${actor.id}:${body.studentId}`).digest("hex"));
    const result = await actor.db.runTransaction(async (transaction) => {
      const [profileSnapshot, shortlistSnapshot] = await Promise.all([
        transaction.get(profileRef), transaction.get(shortlistRef),
      ]);
      if (!profileSnapshot.exists || withUserDefaults(profileSnapshot.data()).accountStatus !== "active" || !profileSnapshot.data().username) {
        throw new AuthorizationError(404, "CANDIDATE_NOT_FOUND", "This public student profile is unavailable.");
      }
      if (shortlistSnapshot.exists) return { saved: false, alreadySaved: true };
      transaction.create(shortlistRef, {
        recruiterId: actor.id,
        companyId,
        studentId: body.studentId,
        notes,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return { saved: true, alreadySaved: false };
    });
    return Response.json(result, { status: result.saved ? 201 : 200 });
  } catch (error) {
    return authorizationErrorResponse(error, "The candidate could not be saved.");
  }
}
