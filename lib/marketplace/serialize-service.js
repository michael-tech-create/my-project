import { withServiceDefaults } from "@/lib/db/defaults";

export function serializeServiceRecord(id, data = {}) {
  const service = withServiceDefaults(data);
  return {
    id,
    title: service.title,
    cat: service.cat,
    description: service.description,
    priceNGN: Number.isSafeInteger(service.priceNGN) ? service.priceNGN : null,
    packages: service.packages,
    deliveryDays: service.deliveryDays,
    images: service.images.filter((image) => typeof image === "string"),
    status: service.status,
    campus: service.campus,
    ratingAverage: service.ratingAverage,
    ratingCount: service.ratingCount,
    legacy: !service.providerId,
    sample: false,
  };
}

export function serializePublicService(snapshot) {
  return serializeServiceRecord(snapshot.id, snapshot.data());
}
