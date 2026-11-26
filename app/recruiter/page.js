import { redirect } from "next/navigation";
import RecruiterDashboard from "@/components/recruitment/RecruiterDashboard";
import { getSession } from "@/lib/auth/session";

export const metadata = { title: "Recruiter tools | Campus SkillHub" };

export default async function RecruiterPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=%2Frecruiter");
  return <RecruiterDashboard />;
}
