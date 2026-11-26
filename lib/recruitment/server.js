import { AuthorizationError } from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { timestampToIso } from "@/lib/social/validation";

export function serializeCompany(id, data = {}) {
  return {
    id,
    name: typeof data.name === "string" ? data.name : "",
    description: typeof data.description === "string" ? data.description : "",
    website: typeof data.website === "string" ? data.website : "",
    logoUrl: typeof data.logoUrl === "string" ? data.logoUrl : "",
    campus: typeof data.campus === "string" ? data.campus : "",
    verificationStatus: data.verificationStatus || "unverified",
    createdAt: timestampToIso(data.createdAt),
  };
}

export function serializeJob(id, data = {}, company = null) {
  return {
    id,
    companyId: data.companyId || "",
    company: company ? serializeCompany(company.id, company.data) : null,
    title: typeof data.title === "string" ? data.title : "",
    description: typeof data.description === "string" ? data.description : "",
    type: data.type || "job",
    status: data.status || "closed",
    campus: typeof data.campus === "string" ? data.campus : "",
    location: typeof data.location === "string" ? data.location : "",
    compensation: typeof data.compensation === "string" ? data.compensation : "",
    skills: Array.isArray(data.skills) ? data.skills.slice(0, 20) : [],
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export function serializeApplication(id, data = {}) {
  const applicant = data.applicantSnapshot && typeof data.applicantSnapshot === "object" ? data.applicantSnapshot : {};
  return {
    id,
    jobId: data.jobId || "",
    studentId: data.studentId || "",
    applicant: {
      name: typeof applicant.name === "string" ? applicant.name : "Campus SkillHub member",
      username: typeof applicant.username === "string" ? applicant.username : "",
      headline: typeof applicant.headline === "string" ? applicant.headline : "",
      university: typeof applicant.university === "string" ? applicant.university : "",
      department: typeof applicant.department === "string" ? applicant.department : "",
      skills: Array.isArray(applicant.skills) ? applicant.skills.slice(0, 20) : [],
    },
    proposal: typeof data.proposal === "string" ? data.proposal : "",
    status: data.status || "submitted",
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

export function serializeInterview(id, data = {}) {
  return {
    id,
    jobId: data.jobId || "",
    applicationId: data.applicationId || "",
    studentId: data.studentId || "",
    recruiterId: data.recruiterId || "",
    scheduledAt: timestampToIso(data.scheduledAt),
    meetingType: data.meetingType || "video",
    location: typeof data.location === "string" ? data.location : "",
    note: typeof data.note === "string" ? data.note : "",
    status: data.status || "scheduled",
    createdAt: timestampToIso(data.createdAt),
  };
}

export async function loadCompany(db, companyId) {
  if (!companyId) return null;
  const snapshot = await db.collection(collections.companies).doc(companyId).get();
  return snapshot.exists ? { id: snapshot.id, data: snapshot.data() } : null;
}

export function requireRecruiter(actor) {
  if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to use recruiter tools.");
  if (actor.profile.capabilities?.recruiter !== true) {
    throw new AuthorizationError(403, "CAPABILITY_REQUIRED", "Enable recruiter tools from your profile to continue.");
  }
}

export function companyOwnedBy(company, userId) {
  return Array.isArray(company?.ownerIds) && company.ownerIds.includes(userId);
}
