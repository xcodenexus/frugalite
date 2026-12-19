"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CalendarDays, Home, LayoutDashboard, Menu, MessageCircle, ReceiptText, Settings2, WalletCards, X } from "lucide-react";
import { useState } from "react";
import { signOut } from "@/app/logout/actions";
import { BrandMark } from "@/components/brand-mark";

const navigation = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ReceiptText },
  { href: "/assistant", label: "AI Assistant", icon: MessageCircle },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/budgets", label: "Budgets", icon: WalletCards },
  { href: "/recaps", label: "Financial Recaps", icon: CalendarDays },
];

export function AppShell({ children, displayName = "Your account" }: { children: React.ReactNode; displayName?: string }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const isActive = (href: string) => href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="app-frame">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`} aria-label="Main navigation">
        <Link href="/" className="brand" onClick={() => setMenuOpen(false)}><span className="brand-icon"><BrandMark size={34} /></span><span>Frugalite</span></Link>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav">
          {navigation.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} className={`nav-link ${isActive(href) ? "nav-link-active" : ""}`} onClick={() => setMenuOpen(false)}><Icon size={17} strokeWidth={1.8} /><span>{label}</span></Link>)}
        </nav>
        <div className="sidebar-bottom"><Link href="/settings" aria-current={isActive("/settings") ? "page" : undefined} className={`nav-link ${isActive("/settings") ? "nav-link-active" : ""}`}><Settings2 size={17} strokeWidth={1.8} /><span>Settings</span></Link><form action={signOut}><button className="nav-link signout-link" type="submit">Sign out</button></form><div className="profile-mini"><span className="avatar">{displayName.trim().charAt(0).toUpperCase() || "F"}</span><span><strong>{displayName}</strong><small>Personal finance</small></span></div></div>
      </aside>

      {menuOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <div className="main-column">
        <header className="topbar"><button className="mobile-menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Close menu" : "Open menu"}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button><div className="breadcrumbs"><span>Workspace</span><span className="breadcrumb-divider">/</span><span>{navigation.find((item) => isActive(item.href))?.label ?? (pathname === "/settings" ? "Settings" : "Dashboard")}</span></div><div className="topbar-right"><span className="region-chip">NGN <span aria-hidden="true">⌄</span></span><span className="topbar-avatar">F</span></div></header>
        <main className="main-content">{children}</main>
        <nav className="bottom-nav" aria-label="Mobile navigation">
          {[
            { href: "/", label: "Home", icon: Home },
            { href: "/transactions", label: "Activity", icon: ReceiptText },
            { href: "/assistant", label: "Frugalite", icon: null },
            { href: "/analytics", label: "Insights", icon: BarChart3 },
            { href: "/budgets", label: "Budgets", icon: WalletCards },
          ].map(({ href, label, icon: Icon }) => <Link key={href} href={href} prefetch aria-current={isActive(href) ? "page" : undefined} className={`bottom-nav-item ${href === "/assistant" ? "bottom-nav-ask" : ""} ${isActive(href) ? "bottom-nav-active" : ""}`}>{Icon ? <Icon size={17} strokeWidth={1.9} /> : <span className="bottom-nav-brand-icon"><BrandMark size={22} /></span>}<span>{label}</span></Link>)}
        </nav>
      </div>
    </div>
  );
}
