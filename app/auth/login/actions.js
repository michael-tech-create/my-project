"use server";

import { signIn } from "@/auth";
import { redirect } from "next/navigation";
import { getAuthSetupStatus } from "@/lib/auth/config";

export async function loginWithGoogle() {
  if (!getAuthSetupStatus().ready) redirect("/auth/login?setup=required");
  return await signIn("google", { redirectTo: "/dashboard/profile" });
}
