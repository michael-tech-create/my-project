import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import ProviderDashboard from "@/components/provider/ProviderDashboard";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=%2Fdashboard");

  return <ProviderDashboard user={session.user} />;
}
