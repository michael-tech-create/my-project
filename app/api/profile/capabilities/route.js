import { FieldValue } from "firebase-admin/firestore";
import { collections } from "@/lib/db/collections";
import { SELF_SERVICE_CAPABILITIES } from "@/lib/auth/capabilities";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
} from "@/lib/auth/authorization";

export async function POST(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) {
      throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to enable a capability.");
    }

    const body = await readJsonBody(request);
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).length !== 1 ||
      !SELF_SERVICE_CAPABILITIES.includes(body.capability)
    ) {
      throw new AuthorizationError(400, "INVALID_CAPABILITY", "Choose an available account capability.");
    }

    const capability = body.capability;
    const userRef = actor.db.collection(collections.users).doc(actor.id);
    const update = {
      capabilities: { [capability]: true },
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (!actor.profile.createdAt) update.createdAt = FieldValue.serverTimestamp();
    await userRef.set(update, { merge: true });

    return Response.json({
      capabilities: {
        ...actor.profile.capabilities,
        [capability]: true,
      },
    });
  } catch (error) {
    return authorizationErrorResponse(error, "The capability could not be enabled.");
  }
}
