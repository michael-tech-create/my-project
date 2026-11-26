import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";

export async function AuthorizationCheck() {
  const session = await getSession();
  if (session?.user) redirect("/dashboard");
}
