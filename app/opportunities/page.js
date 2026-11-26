import JobBoard from "@/components/recruitment/JobBoard";
import { getSession } from "@/lib/auth/session";

export const metadata = {
  title: "Jobs and internships | Campus SkillHub",
  description: "Find campus jobs, internships, and freelance opportunities from organisations recruiting student talent.",
};

export default async function OpportunitiesPage() {
  const session = await getSession();
  return <JobBoard currentUserId={session?.user?.id || null} />;
}
