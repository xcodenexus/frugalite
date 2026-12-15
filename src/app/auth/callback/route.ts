import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const code = requestUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/login?error=credentials", baseUrl));
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.redirect(new URL("/login?setup=required", baseUrl));
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/login?error=credentials", baseUrl));
  return NextResponse.redirect(new URL("/", baseUrl));
}
