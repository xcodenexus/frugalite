import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, ChevronRight, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { InstallAppButton } from "@/components/marketing/install-app-button";

export function MarketingHome() {
  return <main className="marketing-home">
    <header className="marketing-header">
      <Link href="/" className="marketing-brand" aria-label="Frugalite home"><BrandMark size={38} /><span>Frugalite</span></Link>
      <nav className="marketing-nav" aria-label="Main navigation"><a href="#how-it-works">How it works</a><a href="#built-for-real-life">Built for real life</a></nav>
      <div className="marketing-actions"><Link className="marketing-signin" href="/login">Sign in</Link><Link className="button button-primary marketing-top-cta" href="/signup">Create your account <ArrowRight size={16} /></Link></div>
    </header>

    <section className="marketing-hero">
      <div className="marketing-copy">
        <p className="marketing-eyebrow"><span /> YOUR MONEY, IN CONTEXT</p>
        <h1>Know where your money is <em>really</em> going.</h1>
        <p className="marketing-intro">A clear, human way to keep track of what comes in and what goes out—whether it is for you or your business.</p>
        <div className="marketing-hero-actions"><Link className="button button-primary" href="/signup">Get started <ArrowRight size={17} /></Link><Link className="marketing-secondary" href="#how-it-works">See how it works <ChevronRight size={16} /></Link><InstallAppButton /></div>
        <div className="marketing-trust"><ShieldCheck size={16} /><span>Your records stay yours. Every entry is saved only after you confirm it.</span></div>
      </div>

      <div className="marketing-visual" aria-label="Illustration of a sample monthly money summary">
        <div className="marketing-visual-orbit" aria-hidden="true" />
        <div className="marketing-paper">
          <div className="sample-label"><span>AN EXAMPLE</span><span>DECEMBER</span></div>
          <h2>A clearer picture.</h2>
          <p className="sample-caption">Your recorded activity</p>
          <div className="sample-net"><span>Money left after spending</span><strong>₦43,500</strong><small><ArrowDownRight size={14} /> example only</small></div>
          <div className="sample-lines"><div><span className="sample-icon income"><ArrowDownRight size={15} /></span><span><b>Income</b><small>2 entries</small></span><strong>₦85,000</strong></div><div><span className="sample-icon expense"><ArrowUpRight size={15} /></span><span><b>Spending</b><small>4 entries</small></span><strong>₦41,500</strong></div></div>
          <div className="sample-chart" aria-hidden="true"><span style={{ height: "30%" }} /><span style={{ height: "48%" }} /><span style={{ height: "39%" }} /><span style={{ height: "69%" }} /><span style={{ height: "52%" }} /><span style={{ height: "82%" }} /><span style={{ height: "62%" }} /><span style={{ height: "100%" }} /></div>
          <p className="sample-footnote">Illustrative figures, not a real account</p>
        </div>
        <div className="marketing-note-card"><span><Check size={14} /></span><div><b>Reviewed by you</b><small>You stay in control of every record.</small></div></div>
      </div>
    </section>

    <section className="marketing-how" id="how-it-works">
      <div className="marketing-section-heading"><p className="marketing-eyebrow">A SIMPLE DAILY HABIT</p><h2>Say it. Check it. Keep moving.</h2><p>Less setup, more clarity. Frugalite keeps the process focused on your real activity.</p></div>
      <div className="marketing-steps">
        <article><span className="step-number">01</span><h3>Record what happened</h3><p>Add income or spending yourself, or describe it in everyday language to the assistant.</p></article>
        <article><span className="step-number">02</span><h3>Review the details</h3><p>Check the amount, category, and whether it was personal or business before saving.</p></article>
        <article><span className="step-number">03</span><h3>See the full picture</h3><p>Use your saved activity to understand spending and compare periods over time.</p></article>
      </div>
    </section>

    <section className="marketing-assistant" id="built-for-real-life">
      <div className="marketing-assistant-copy"><p className="marketing-eyebrow">YOUR AI ASSISTANT</p><h2>An AI assistant that understands how you speak.</h2><p>Type naturally in English or Nigerian Pidgin. If something important is unclear, Frugalite asks one short question before preparing a record.</p><Link href="/signup" className="marketing-text-link">Try Frugalite <ArrowRight size={16} /></Link></div>
      <div className="marketing-chat-example"><div className="example-chat-header"><BrandMark size={30} /><span><b>Ask Frugalite</b><small>Example conversation</small></span></div><div className="example-chat-bubble user">I just spend 5k for food now.</div><div className="example-chat-bubble assistant">Was this for you personally, or for your business?</div><div className="example-chat-footnote"><span /> One clear follow-up, then you review the entry.</div></div>
    </section>

    <footer className="marketing-footer"><Link href="/" className="marketing-brand"><BrandMark size={30} /><span>Frugalite</span></Link><span>Clear records. Better decisions.</span><InstallAppButton /></footer>
  </main>;
}
