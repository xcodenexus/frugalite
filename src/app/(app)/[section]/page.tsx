import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

const sections: Record<string, { title: string; eyebrow: string; description: string }> = {
  budgets: { title: "Budgets", eyebrow: "SPENDING PLAN", description: "Set category limits and track real spending against them." },
  recaps: { title: "Financial Recaps", eyebrow: "YOUR FINANCIAL STORY", description: "Review weekly and monthly patterns from verified records." },
  settings: { title: "Settings", eyebrow: "YOUR ACCOUNT", description: "Manage your profile, currency, and security preferences." },
};

export function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> {
  return params.then(({ section }) => ({ title: sections[section]?.title ?? "Page not found" }));
}

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const content = sections[section];
  if (!content) return <div className="page-stack"><p className="eyebrow">NOT FOUND</p><h1>We couldn’t find that page.</h1><Link className="button button-primary fit-content" href="/">Back to dashboard <ArrowRight size={16} /></Link></div>;
  return <div className="page-stack"><div className="page-heading"><div><p className="eyebrow">{content.eyebrow}</p><h1>{content.title}</h1><p className="muted">{content.description}</p></div></div><section className="module-empty panel"><span className="empty-icon"><Sparkles size={19} /></span><h2>Your records stay the source of truth</h2><p>This section is being connected to your secure financial data. Totals and progress will come from your saved records.</p><Link href="/transactions" className="button button-outline">Open transactions <ArrowRight size={16} /></Link></section></div>;
}
