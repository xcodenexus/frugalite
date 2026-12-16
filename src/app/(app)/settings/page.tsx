import type { Metadata } from "next";
import { SettingsManager } from "@/components/settings/settings-manager";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <SettingsManager name="" email="" dataError />;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <SettingsManager name="" email="" dataError />;
  const { data, error } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  return <SettingsManager name={data?.display_name ?? ""} email={user.email ?? ""} dataError={Boolean(error)} />;
}
