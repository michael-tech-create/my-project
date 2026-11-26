import TalentDirectory from "@/components/recruitment/TalentDirectory";
import { getSession } from "@/lib/auth/session";

export const metadata = {
  title: "Student talent | Campus SkillHub",
  description: "Discover public student profiles, skills, projects, and availability.",
};

export default async function TalentPage() {
  const session = await getSession();
  return <TalentDirectory currentUserId={session?.user?.id || null} />;
}
