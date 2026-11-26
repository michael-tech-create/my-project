import SocialFeed from "@/components/social/SocialFeed";
import { getSession } from "@/lib/auth/session";

export const metadata = {
  title: "Student feed | Campus SkillHub",
  description: "Share student projects, skills, and professional updates with the campus community.",
};

export default async function FeedPage({ searchParams }) {
  const session = await getSession();
  const query = await searchParams;
  const authorId = typeof query?.author === "string" ? query.author : "";
  const initialQuery = typeof query?.q === "string" ? query.q : "";
  return <SocialFeed currentUserId={session?.user?.id || null} initialAuthorId={authorId} initialQuery={initialQuery} />;
}
