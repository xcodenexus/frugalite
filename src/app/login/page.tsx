import type { Metadata } from "next";
import Link from "next/link";
import { signIn } from "./actions";
import { BrandMark } from "@/components/brand-mark";

export const metadata: Metadata = { title: "Sign in" };

const messages: Record<string, string> = {
  credentials: "We couldn’t sign you in with those details.",
  invalid: "Enter a valid email and password.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const errorKey = typeof params.error === "string" ? params.error : "";
  const setupRequired = params.setup === "required";
  return <main className="auth-page"><section className="auth-card">
    <Link href="/" className="auth-brand"><span className="brand-icon"><BrandMark size={34} /></span><span>Frugalite</span></Link>
    <p className="eyebrow">WELCOME BACK</p><h1>Sign in</h1><p className="auth-copy">Pick up where you left off with your money.</p>
    {setupRequired && <p className="form-message form-error">Connect Supabase to enable account access. See docs/SUPABASE_LOCAL.md in the workspace.</p>}
    {params["check-email"] && <p className="form-message form-success">Check your inbox to confirm your email, then sign in.</p>}
    {messages[errorKey] && <p className="form-message form-error">{messages[errorKey]}</p>}
    <form action={signIn} className="auth-form">
      <label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
      <label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required maxLength={128} />
      <button className="button button-primary auth-submit" type="submit">Sign in</button>
    </form>
    <p className="auth-footer">New to Frugalite? <Link href="/signup">Create an account</Link></p>
  </section></main>;
}
