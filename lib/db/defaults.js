import { defaultCapabilities } from "@/lib/auth/capabilities";

export function withUserDefaults(data = {}) {
  const capabilities = {
    ...defaultCapabilities(),
    ...(data.capabilities && typeof data.capabilities === "object" && !Array.isArray(data.capabilities)
      ? data.capabilities
      : {}),
  };

  return {
    name: data.name ?? "",
    email: data.email ?? "",
    image: data.image ?? "",
    emailVerified: data.emailVerified ?? null,
    username: data.username ?? "",
    headline: data.headline ?? "",
    bio: data.bio ?? "",
    university: data.university ?? "",
    department: data.department ?? "",
    skills: Array.isArray(data.skills) ? data.skills : [],
    interests: Array.isArray(data.interests) ? data.interests : [],
    capabilities: {
      student: capabilities.student !== false,
      provider: capabilities.provider === true,
      recruiter: capabilities.recruiter === true,
      organisation: capabilities.organisation === true,
      moderator: capabilities.moderator === true,
      superAdmin: capabilities.superAdmin === true,
    },
    verificationStatus: data.verificationStatus ?? "unverified",
    accountStatus: data.accountStatus ?? "active",
    coverImage: data.coverImage ?? "",
    education: Array.isArray(data.education) ? data.education : [],
    experience: Array.isArray(data.experience) ? data.experience : [],
    projects: Array.isArray(data.projects) ? data.projects : [],
    certificates: Array.isArray(data.certificates) ? data.certificates : [],
    socialLinks:
      data.socialLinks && typeof data.socialLinks === "object" && !Array.isArray(data.socialLinks)
        ? data.socialLinks
        : {},
    availability: data.availability ?? "unavailable",
    profileCompletion:
      typeof data.profileCompletion === "number" ? data.profileCompletion : 0,
    createdAt: data.createdAt ?? null,
    lastActiveAt: data.lastActiveAt ?? null,
  };
}

export function withServiceDefaults(data = {}) {
  return {
    title: data.title || "Untitled service",
    cat: data.cat || "General",
    providerId: data.providerId ?? null,
    description: data.description ?? "",
    priceNGN: typeof data.priceNGN === "number" ? data.priceNGN : null,
    packages: Array.isArray(data.packages) ? data.packages : [],
    deliveryDays: typeof data.deliveryDays === "number" ? data.deliveryDays : null,
    images: Array.isArray(data.images) ? data.images : [],
    status: data.status ?? "active",
    campus: data.campus ?? "",
    ratingAverage: typeof data.ratingAverage === "number" ? data.ratingAverage : 0,
    ratingCount: typeof data.ratingCount === "number" ? data.ratingCount : 0,
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

export function withTransactionDefaults(data = {}) {
  const verifiedByServer = data.verificationSource === "paystack" && Boolean(data.verifiedAt);
  const storedStatus = data.status ?? "pending_payment";
  const status =
    storedStatus === "verified" && !verifiedByServer ? "legacy_unverified" : storedStatus;

  return {
    ref: data.ref ?? "",
    title: data.title ?? "",
    category: data.category ?? data.cat ?? "",
    amountNGN: typeof data.amountNGN === "number" ? data.amountNGN : null,
    amountKobo: Number.isSafeInteger(data.amountKobo) ? data.amountKobo : null,
    payerId: data.payerId ?? null,
    providerId: data.providerId ?? null,
    orderId: data.orderId ?? null,
    provider: data.provider ?? null,
    reference: data.reference ?? data.ref ?? "",
    bank: data.bank ?? "",
    accountNumber: data.accountNumber ?? "",
    accountName: data.accountName ?? "",
    status,
    verificationSource: data.verificationSource ?? null,
    verifiedAt: data.verifiedAt ?? null,
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}
