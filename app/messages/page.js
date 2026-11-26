import { redirect } from "next/navigation";
import MessagingCenter from "@/components/communication/MessagingCenter";
import { getSession } from "@/lib/auth/session";

export const metadata = { title: "Messages | Campus SkillHub" };
export const dynamic = "force-dynamic";

export default async function MessagesPage({ searchParams }) {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=%2Fmessages");
  const params = await searchParams;
  const conversationId = typeof params?.conversation === "string" ? params.conversation : "";
  const callId = typeof params?.call === "string" ? params.call : "";
  return <MessagingCenter currentUserId={session.user.id} initialConversationId={conversationId} initialCallId={callId} />;
}
