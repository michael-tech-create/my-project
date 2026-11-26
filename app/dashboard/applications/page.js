import { redirect } from "next/navigation";
import MyApplications from "@/components/recruitment/MyApplications";
import { getSession } from "@/lib/auth/session";

export const metadata = { title: "My applications | Campus SkillHub" };

export default async function ApplicationsPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=%2Fdashboard%2Fapplications");
  return <MyApplications />;
}
