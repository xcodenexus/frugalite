import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

const sections: Record<string, { title: string; eyebrow: string; description: string; action: string; href: string }> = {
  transactions: { title: "Transactions", eyebrow: "YOUR LEDGER", description: "Every inflow and outflow, kept clear and organized.", action: "Record a transaction", href: "/transactions" },
  assistant: { title: "AI Assistant", eyebrow: "FRUGALITE", description: "Talk through a transaction or ask about your money.", action: "Start with a manual transaction", href: "/transactions" },
  analytics: { title: "Analytics", eyebrow: "MONEY INSIGHTS", description: "Understand where your money goes over time.", action: "Add your first transaction", href: "/transactions" },
  budgets: { title: "Budgets", eyebrow: "SPENDING PLAN", description: "Give every category a thoughtful limit.", action: "Record activity to get started", href: "/transactions" },
  recaps: { title: "Financial Recaps", eyebrow: "YOUR FINANCIAL STORY", description: "Review your week and month with figures grounded in your records.", action: "Add transactions to build your first recap", href: "/transactions" },
  settings: { title: "Settings", eyebrow: "YOUR ACCOUNT", description: "Manage your profile, preferences, and security.", action: "Profile setup will be available with account access", href: "/" },
};

export function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> {
  return params.then(({ section }) => ({ title: sections[section]?.title ?? "Page not found" }));
}

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const content = sections[section];
  if (!content) return <div className="page-stack"><p className="eyebrow">NOT FOUND</p><h1>We couldn’t find that page.</h1><Link className="button button-primary fit-content" href="/">Back to dashboard <ArrowRight size={16} /></Link></div>;

  return (
    <div className="page-stack">
      <div className="page-heading"><div><p className="eyebrow">{content.eyebrow}</p><h1>{content.title}</h1><p className="muted">{content.description}</p></div></div>
      <section className="module-empty panel">
        <span className="empty-icon"><Sparkles size={19} /></span>
        <h2>Built around your real financial records</h2>
        <p>This section is ready for your data. The next setup step connects your secure account and transaction ledger.</p>
        <Link href={content.href} className="button button-outline">{content.action}<ArrowRight size={16} /></Link>
      </section>
    </div>
  );
}
