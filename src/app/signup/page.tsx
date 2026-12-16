import type { Metadata } from "next";
import Link from "next/link";
import { signUp } from "./actions";
import { BrandMark } from "@/components/brand-mark";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const hasError = typeof params.error === "string";
  return <main className="auth-page"><section className="auth-card">
    <Link href="/" className="auth-brand"><span className="brand-icon"><BrandMark size={34} /></span><span>Frugalite</span></Link>
    <p className="eyebrow">A FRESH START</p><h1>Create your account</h1><p className="auth-copy">Your financial records stay private to your account.</p>
    {params.setup === "required" && <p className="form-message form-error">Connect Supabase to enable account creation. See docs/SUPABASE_LOCAL.md in the workspace.</p>}
    {hasError && params.setup !== "required" && <p className="form-message form-error">We couldn’t create your account. Check the fields and try again.</p>}
    <form action={signUp} className="auth-form">
      <label htmlFor="name">Name</label><input id="name" name="name" type="text" autoComplete="name" required minLength={1} maxLength={80} />
      <label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
      <label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} aria-describedby="password-help" /><small id="password-help">Use at least 12 characters.</small>
      <button className="button button-primary auth-submit" type="submit">Create account</button>
    </form>
    <p className="auth-footer">Already registered? <Link href="/login">Sign in</Link></p>
  </section></main>;
}
