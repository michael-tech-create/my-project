import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { getSession } from "@/lib/auth/session";
import ProfileEditor from "@/components/profile/ProfileEditor";

export default async function ProfilePage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect("/auth/login?callbackUrl=%2Fdashboard%2Fprofile");
  }

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return <ProfileEditor logoutAction={logout} user={session.user} />;
}
