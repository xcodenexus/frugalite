import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { DashboardPage } from "@/components/dashboard/dashboard-page";
import { MarketingHome } from "@/components/marketing/marketing-home";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Frugalite — Your money, in context",
  description: "Track income and spending, understand your patterns, and keep your records clear with Frugalite.",
};

export default async function HomePage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <MarketingHome />;

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return <MarketingHome />;

  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  return <AppShell displayName={profile?.display_name || "Your account"}><DashboardPage /></AppShell>;
}
