import { FieldValue } from "firebase-admin/firestore";
import { collections } from "@/lib/db/collections";
import { parseServiceInput } from "@/lib/marketplace/service-validation";
import { serializePublicService } from "@/lib/marketplace/serialize-service";
import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  requireCapability,
  readJsonBody,
} from "@/lib/auth/authorization";

async function getOwnedService(actor, serviceId) {
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(serviceId || "")) {
    throw new AuthorizationError(404, "SERVICE_NOT_FOUND", "That service could not be found.");
  }

  const serviceRef = actor.db.collection(collections.services).doc(serviceId);
  const snapshot = await serviceRef.get();
  if (!snapshot.exists || snapshot.data()?.providerId !== actor.id) {
    throw new AuthorizationError(404, "SERVICE_NOT_FOUND", "That service could not be found.");
  }
  return { ref: serviceRef, snapshot };
}

export async function PATCH(request, context) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) {
      throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to update a service.");
    }
    requireCapability(actor, "provider");

    const { serviceId } = await context.params;
    const { ref, snapshot } = await getOwnedService(actor, serviceId);
    const body = await readJsonBody(request);
    if (body?.status && Object.keys(body).length === 1) {
      if (!["active", "paused"].includes(body.status)) {
        throw new AuthorizationError(400, "INVALID_STATUS", "Choose active or paused status.");
      }
      await ref.update({ status: body.status, updatedAt: FieldValue.serverTimestamp() });
    } else {
      const update = parseServiceInput(body);
      await ref.update({ ...update, updatedAt: FieldValue.serverTimestamp() });
    }

    const updated = await ref.get();
    return Response.json({ service: serializePublicService(updated) });
  } catch (error) {
    return authorizationErrorResponse(error, "The service could not be updated.");
  }
}

export async function DELETE(_request, context) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) {
      throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to delete a service.");
    }
    requireCapability(actor, "provider");

    const { serviceId } = await context.params;
    const { ref } = await getOwnedService(actor, serviceId);
    await ref.delete();
    return Response.json({ deleted: true });
  } catch (error) {
    return authorizationErrorResponse(error, "The service could not be deleted.");
  }
}
