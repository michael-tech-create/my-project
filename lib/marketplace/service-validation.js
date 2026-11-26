import { AuthorizationError } from "@/lib/auth/authorization";

const validCategories = [
  "Tutoring",
  "Tech",
  "Catering",
  "Fashion",
  "Entertainment",
  "stylish haircut for men",
  "Beauty",
];
const allowedPackageNames = ["Basic", "Standard", "Premium"];

export function parseServiceInput(payload) {
  const allowedFields = new Set(["title", "cat", "description", "packages"]);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new AuthorizationError(400, "INVALID_SERVICE", "Send a service listing to continue.");
  }

  const unknownFields = Object.keys(payload).filter((field) => !allowedFields.has(field));
  if (unknownFields.length) {
    throw new AuthorizationError(400, "INVALID_SERVICE", "One or more service fields cannot be changed here.");
  }

  const title = typeof payload.title === "string" ? payload.title.trim() : "";
  const cat = typeof payload.cat === "string" ? payload.cat.trim() : "";
  const description = typeof payload.description === "string" ? payload.description.trim() : "";

  if (title.length < 3 || title.length > 90) {
    throw new AuthorizationError(400, "INVALID_SERVICE", "Service titles must be 3–90 characters.");
  }
  if (!validCategories.includes(cat)) {
    throw new AuthorizationError(400, "INVALID_SERVICE", "Choose a category from the catalogue.");
  }
  if (description.length < 15 || description.length > 1200) {
    throw new AuthorizationError(400, "INVALID_SERVICE", "Descriptions must be 15–1,200 characters.");
  }
  if (!Array.isArray(payload.packages) || payload.packages.length < 1 || payload.packages.length > 3) {
    throw new AuthorizationError(400, "INVALID_PACKAGES", "Add at least one package and no more than three.");
  }

  const packages = payload.packages.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new AuthorizationError(400, "INVALID_PACKAGES", "Each package needs a name, price, and delivery time.");
    }
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const priceNGN = Number(item.priceNGN);
    const deliveryDays = Number(item.deliveryDays);
    const packageDescription = typeof item.description === "string" ? item.description.trim() : "";
    if (
      !allowedPackageNames.includes(name) ||
      !Number.isSafeInteger(priceNGN) ||
      priceNGN < 100 ||
      priceNGN > 100000000 ||
      !Number.isInteger(deliveryDays) ||
      deliveryDays < 1 ||
      deliveryDays > 90 ||
      packageDescription.length > 180
    ) {
      throw new AuthorizationError(400, "INVALID_PACKAGES", "Check each package name, price, and delivery time.");
    }
    return { name, priceNGN, deliveryDays, description: packageDescription };
  });

  if (new Set(packages.map((item) => item.name)).size !== packages.length) {
    throw new AuthorizationError(400, "INVALID_PACKAGES", "Package names must be unique.");
  }

  return {
    title,
    cat,
    description,
    packages,
    priceNGN: Math.min(...packages.map((item) => item.priceNGN)),
    deliveryDays: Math.min(...packages.map((item) => item.deliveryDays)),
  };
}
