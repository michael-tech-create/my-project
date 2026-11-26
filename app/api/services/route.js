import { getAdminFirestore } from "@/lib/firebase/admin";
import { collections } from "@/lib/db/collections";
import {
  getAuthenticatedActor,
  requireCapability,
  readJsonBody,
  AuthorizationError,
  authorizationErrorResponse,
} from "@/lib/auth/authorization";
import { FieldValue } from "firebase-admin/firestore";
import { parseServiceInput } from "@/lib/marketplace/service-validation";
import {
  serializePublicService,
  serializeServiceRecord,
} from "@/lib/marketplace/serialize-service";

const sampleServices = [
  { title: "Math Tutor", cat: "Tutoring", image: "/student.jpg" },
  { title: "Web Developer", cat: "Tech", image: "/tech.jpg" },
  { title: "Catering for Events", cat: "Catering", image: "/catering.jpg" },
  { title: "Fashion Designer", cat: "Fashion", image: "/fashion-designer.webp" },
  { title: "DJ for Parties", cat: "Entertainment", image: "/dj.jpeg" },
  {
    title: "Barbers",
    cat: "stylish haircut for men",
    image: "/barber.webp",
  },
  { title: "Hairdressers", cat: "Beauty", image: "/hairdressers.jpg" },
].map((service) => ({
  ...service,
  sample: true,
  description: "Example category from the original Campus SkillHub catalogue.",
}));

export async function GET(request) {
  const isMine = new URL(request.url).searchParams.get("mine") === "true";

  if (isMine) {
    try {
      const actor = await getAuthenticatedActor();
      if (!actor) {
        throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in to view your services.");
      }
      requireCapability(actor, "provider");
      const snapshot = await actor.db
        .collection(collections.services)
        .where("providerId", "==", actor.id)
        .limit(100)
        .get();
      return Response.json(snapshot.docs.map(serializePublicService));
    } catch (error) {
      return authorizationErrorResponse(error, "Your services could not be loaded.");
    }
  }

  let db;

  try {
    db = getAdminFirestore();
  } catch (error) {
    console.error("The public service catalogue could not connect to Firestore.", error);
    return Response.json(
      { error: "The service catalogue is temporarily unavailable." },
      { status: 503 }
    );
  }

  if (!db) return Response.json(sampleServices);

  try {
    const snapshot = await db.collection(collections.services).limit(60).get();
    if (snapshot.empty) return Response.json(sampleServices);

    const services = snapshot.docs
      .map(serializePublicService)
      .filter((service) => service.status === "active");

    return Response.json(services);
  } catch (error) {
    console.error("The public service catalogue could not be loaded.", error);
    return Response.json(
      { error: "The service catalogue is temporarily unavailable." },
      { status: 503 }
    );
  }
}

export async function POST(request) {
  try {
    const actor = await getAuthenticatedActor();
    if (!actor) {
      throw new AuthorizationError(401, "UNAUTHENTICATED", "Sign in before creating a service.");
    }
    requireCapability(actor, "provider");

    const service = parseServiceInput(await readJsonBody(request));
    const serviceRef = actor.db.collection(collections.services).doc();
    const now = FieldValue.serverTimestamp();
    const data = {
      ...service,
      providerId: actor.id,
      campus: actor.profile.university,
      images: [],
      status: "active",
      ratingAverage: 0,
      ratingCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    await serviceRef.set(data);

    return Response.json(
      { service: serializeServiceRecord(serviceRef.id, service) },
      { status: 201 }
    );
  } catch (error) {
    return authorizationErrorResponse(error, "The service could not be created.");
  }
}
