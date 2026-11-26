import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { withUserDefaults } from "@/lib/db/defaults";
import { requireSocialDb } from "@/lib/social/server";
import { isDocumentId, safeAuthor } from "@/lib/social/validation";

export async function GET(request) {
  try {
    const actor = await getAuthenticatedActor();
    const db = actor?.db || requireSocialDb();
    const url = new URL(request.url);
    const queryText = (url.searchParams.get("q") || "").trim().toLowerCase().slice(0, 80);
    const university = (url.searchParams.get("university") || "").trim().toLowerCase().slice(0, 120);
    const skill = (url.searchParams.get("skill") || "").trim().toLowerCase().slice(0, 40);
    const availability = url.searchParams.get("availability") || "";
    if (availability && !["available", "busy", "unavailable"].includes(availability)) {
      throw new AuthorizationError(400, "INVALID_AVAILABILITY", "Choose available, busy, or unavailable.");
    }
    const cursor = url.searchParams.get("cursor");
    const requestedLimit = Number.parseInt(url.searchParams.get("limit") || "20", 10);
    const limit = Number.isFinite(requestedLimit) ? Math.min(30, Math.max(5, requestedLimit)) : 20;
    let query = db.collection(collections.usernames).orderBy("createdAt", "desc");
    if (cursor) {
      if (!isDocumentId(cursor)) throw new AuthorizationError(400, "INVALID_CURSOR", "The candidate cursor is invalid.");
      const cursorSnapshot = await db.collection(collections.usernames).doc(cursor).get();
      if (!cursorSnapshot.exists) throw new AuthorizationError(400, "INVALID_CURSOR", "The candidate cursor has expired.");
      query = query.startAfter(cursorSnapshot);
    }
    const filtered = Boolean(queryText || university || skill || availability);
    const result = await query.limit(filtered ? 100 : limit + 1).get();
    const hasMore = filtered ? result.docs.length === 100 : result.docs.length > limit;
    const usernameDocs = filtered || !hasMore ? result.docs : result.docs.slice(0, limit);
    const userSnapshots = await Promise.all(usernameDocs.map((doc) =>
      db.collection(collections.users).doc(doc.data().userId).get()
    ));
    const matched = userSnapshots.map((snapshot, index) => {
      if (!snapshot.exists) return null;
      const profile = withUserDefaults(snapshot.data());
      if (profile.accountStatus !== "active" || !profile.username) return null;
      const experience = profile.experience.map((item) => `${item?.title || ""} ${item?.company || ""} ${item?.description || ""}`).join(" ");
      const searchable = `${profile.name} ${profile.headline} ${profile.bio} ${profile.university} ${profile.department} ${profile.skills.join(" ")} ${experience}`.toLowerCase();
      if (queryText && !searchable.includes(queryText)) return null;
      if (university && !profile.university.toLowerCase().includes(university)) return null;
      if (skill && !profile.skills.some((item) => item.toLowerCase().includes(skill))) return null;
      if (availability && profile.availability !== availability) return null;
      return {
        cursorId: usernameDocs[index].id,
        candidate: {
          ...safeAuthor(snapshot.id, profile),
          bio: profile.bio,
          university: profile.university,
          department: profile.department,
          skills: profile.skills.slice(0, 20),
          availability: profile.availability,
          profileCompletion: profile.profileCompletion,
        },
      };
    }).filter(Boolean);
    const visible = matched.slice(0, limit);
    const moreAvailable = hasMore || matched.length > limit;
    return Response.json({
      candidates: visible.map((item) => item.candidate),
      nextCursor: moreAvailable
        ? (filtered && matched.length >= limit
          ? visible.at(-1)?.cursorId
          : usernameDocs.at(-1)?.id) || null
        : null,
      hasMore: moreAvailable,
    });
  } catch (error) {
    return authorizationErrorResponse(error, "Student profiles could not be loaded.");
  }
}
