import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
} from "@/lib/auth/authorization";
import { collections } from "@/lib/db/collections";
import { serializeApplication, serializeJob, loadCompany } from "@/lib/recruitment/server";

export async function GET() {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to view your applications.");
    const result = await actor.db.collection(collections.applications)
      .where("studentId", "==", actor.id)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();
    const entries = await Promise.all(result.docs.map(async (doc) => {
      const data = doc.data();
      const job = await actor.db.collection(collections.jobs).doc(data.jobId).get();
      const company = job.exists ? await loadCompany(actor.db, job.data().companyId) : null;
      return {
        application: serializeApplication(doc.id, data),
        job: job.exists ? serializeJob(job.id, job.data(), company) : null,
      };
    }));
    return Response.json({ applications: entries });
  } catch (error) {
    return authorizationErrorResponse(error, "Your applications could not be loaded.");
  }
}
