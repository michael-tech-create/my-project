import { redirect } from "next/navigation";
import NotificationCenter from "@/components/notifications/NotificationCenter";
import { getSession } from "@/lib/auth/session";

export const metadata = { title: "Notifications | Campus SkillHub" };
export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=%2Fnotifications");
  return <NotificationCenter />;
}
