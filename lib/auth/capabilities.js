export const SELF_SERVICE_CAPABILITIES = ["provider", "recruiter"];
export const SERVER_ASSIGNED_CAPABILITIES = ["organisation", "moderator", "superAdmin"];

export function defaultCapabilities() {
  return {
    student: true,
    provider: false,
    recruiter: false,
    organisation: false,
    moderator: false,
    superAdmin: false,
  };
}

export function hasCapability(user, capability) {
  if (capability === "student") {
    return user?.capabilities?.student !== false;
  }
  return user?.capabilities?.[capability] === true;
}

export function assertNoSelfAdminGrant(updates) {
  if (!updates || typeof updates !== "object") return;

  if (Object.prototype.hasOwnProperty.call(updates, "superAdmin")) {
    throw new Error("Administrative capabilities can only be changed by an authorized server action.");
  }

  const capabilities = updates.capabilities;
  if (!capabilities || typeof capabilities !== "object") return;

  const attemptedServerAssignments = SERVER_ASSIGNED_CAPABILITIES.filter((capability) =>
    Object.prototype.hasOwnProperty.call(capabilities, capability)
  );
  if (attemptedServerAssignments.length > 0) {
    throw new Error(
      `These capabilities can only be changed by an authorized server action: ${attemptedServerAssignments.join(", ")}.`
    );
  }
}
