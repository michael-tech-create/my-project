import {
  AuthorizationError,
  authorizationErrorResponse,
  getAuthenticatedActor,
  readJsonBody,
  requireCapability,
} from "@/lib/auth/authorization";
import {
  buildAIContext,
  enforceAIRateLimit,
  getAISetupStatus,
  requestSpaceXAI,
  validateAIRequest,
} from "@/lib/ai/server";

export async function GET() {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to use the assistant.");
    return Response.json(getAISetupStatus());
  } catch (error) {
    return authorizationErrorResponse(error, "Assistant status could not be loaded.");
  }
}

export async function POST(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to use the assistant.");
    const validation = validateAIRequest(await readJsonBody(request));
    if (validation.error) throw new AuthorizationError(400, "INVALID_AI_REQUEST", validation.error);
    const input = validation.value;
    if (!getAISetupStatus().available) {
      throw new AuthorizationError(503, "AI_UNAVAILABLE", "The assistant is disabled until SPACEXAI_API_KEY is configured.");
    }
    if (input.purpose === "service") requireCapability(actor, "provider");
    if (input.purpose === "recruiter") requireCapability(actor, "recruiter");
    await enforceAIRateLimit(actor);
    const context = await buildAIContext(actor, input);
    const text = await requestSpaceXAI({ ...input, context });
    const sources = context.services || context.opportunities || context.candidates || [];
    return Response.json({ text, sources, purpose: input.purpose });
  } catch (error) {
    return authorizationErrorResponse(error, "The assistant could not complete this request.");
  }
}
