"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const profileInput = z.object({ display_name: z.string().trim().min(1).max(80) });

export async function updateDisplayName(formData: FormData): Promise<{ ok: boolean; message: string }> {
  const input = profileInput.safeParse({ display_name: formData.get("display_name") });
  if (!input.success) return { ok: false, message: "Enter a name of 1 to 80 characters." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Connect Supabase to update your profile." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Your session ended. Sign in again." };
  const { error } = await supabase.from("profiles").update({ display_name: input.data.display_name }).eq("id", user.id);
  if (error) return { ok: false, message: "We couldn’t update your profile." };
  revalidatePath("/settings");
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile updated." };
}

export async function updatePassword(formData: FormData): Promise<{ ok: boolean; message: string }> {
  const parsed = z.object({ password: z.string().min(12).max(128), confirmation: z.string().min(12).max(128) }).safeParse({
    password: formData.get("password"),
    confirmation: formData.get("confirmation"),
  });
  if (!parsed.success || parsed.data.password !== parsed.data.confirmation) return { ok: false, message: "Use a matching password with at least 12 characters." };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Connect Supabase to update your password." };
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { ok: false, message: "Your session ended. Sign in again." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, message: "We couldn’t update your password. Check your account status and try again." };
  revalidatePath("/settings");
  return { ok: true, message: "Password updated." };
}
