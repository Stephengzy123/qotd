import { NavLink } from "@/components/nav-link";
import { AdminThemeToggle } from "./admin-theme-toggle";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/actions";
import { ModeBrand, type Mode } from "@/components/mode-badge";
import { PendingButton } from "@/components/pending-button";

type Link = { href: string; label: string; current?: boolean };

// Top chrome for the contributor, club, and account pages.
export function AppTopbar({ mode, detail, username, links = [], extra }: { mode: Mode; detail?: string; username: string; links?: Link[]; extra?: ReactNode }) {
  return (
    <header className="topbar">
      <ModeBrand mode={mode} detail={detail} />
      <nav className="admin-navigation" aria-label="Pages">
        {links.map((link) => <NavLink key={link.href} href={link.href} className="nav-button" aria-current={link.current ? "page" : undefined}>{link.label}</NavLink>)}
        <NavLink href="/live/calendar" className="nav-button">Calendar</NavLink>
        {extra}
      </nav>
      <div className="account"><AdminThemeToggle /><NavLink href="/account" className="nav-button account-link">{username}</NavLink><form action={logoutAction}><PendingButton className="text-button" pendingText="Signing out…">Sign out</PendingButton></form></div>
    </header>
  );
}
