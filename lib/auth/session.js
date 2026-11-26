import { auth } from "@/auth";
import { getAuthSetupStatus } from "@/lib/auth/config";

function isFrameworkNavigationError(error) {
  const digest = error?.digest;
  return typeof digest === "string" && digest.startsWith("NEXT_");
}

export async function getSession() {
  const status = getAuthSetupStatus();
  if (!status.secret) return null;

  try {
    const session = await auth();
    if (!session?.user) return null;
    return session;
  } catch (error) {
    if (isFrameworkNavigationError(error)) throw error;
    console.error("Auth session lookup failed.", error);
    return null;
  }
}
