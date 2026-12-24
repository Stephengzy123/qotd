import { NavLink } from "@/components/nav-link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/actions";
import { queueCounts } from "@/lib/admin-data";
import { AdminRail } from "@/components/admin-rail";
import { Notice } from "@/components/notice";
import { PendingButton } from "@/components/pending-button";
import { AdminThemeToggle } from "@/components/admin-theme-toggle";

export type AdminPage = "overview" | "calendar" | "timetable" | "analytics" | "pending" | "approved" | "sends" | "clubs" | "settings" | "accounts" | "logs" | "webhooks" | "reports";

export const ADMIN_PAGES: { key: AdminPage; href: string; label: string }[] = [
  { key: "overview", href: "/admin", label: "Overview" },
  { key: "calendar", href: "/admin/calendar", label: "Calendar" },
  { key: "timetable", href: "/admin/timetable", label: "Timetable" },
  { key: "reports", href: "/admin/reports", label: "Inbox" },
  { key: "analytics", href: "/admin/analytics", label: "Analytics" },
  { key: "pending", href: "/admin/pending", label: "Review queue" },
  { key: "approved", href: "/admin/approved", label: "Scheduled" },
  { key: "sends", href: "/admin/sends", label: "Delivery history" },
  { key: "clubs", href: "/admin/clubs", label: "Clubs" },
  { key: "settings", href: "/admin/settings", label: "Settings" },
  { key: "accounts", href: "/admin/accounts", label: "Accounts" },
  { key: "webhooks", href: "/admin/webhooks", label: "Webhooks" },
  { key: "logs", href: "/admin/logs", label: "Logs" },
];

type AdminShellProps = {
  page: AdminPage;
  username: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  notice?: { ok?: string; error?: string };
  children: ReactNode;
};

// Shared chrome for every admin page: rail navigation with live queue counts,
// page heading, notices, and the scheduled-delivery check.
export async function AdminShell({ page, username, title, description, actions, notice, children }: AdminShellProps) {
  const counts = await queueCounts();
  const badges: Partial<Record<AdminPage, { count: number; attention?: boolean }>> = {
    pending: { count: counts.pending, attention: counts.pending > 0 },
    approved: { count: counts.approved },
    sends: { count: counts.failedWeek, attention: counts.failedWeek > 0 },

  };
  return (
    <div className="admin-frame">
      <AdminRail>
        <nav className="rail-nav" aria-label="Admin">
          {[
            { name: "Workspace", keys: ["overview", "calendar", "timetable", "reports"] },
            { name: "Publishing", keys: ["pending", "approved", "sends", "analytics"] },
            { name: "Management", keys: ["clubs", "accounts", "webhooks", "settings", "logs"] },
          ].map(group => <div className="rail-group" key={group.name}>
            <h2>{group.name}</h2>
            {ADMIN_PAGES.filter(item => group.keys.includes(item.key)).map((item) => {
            const badge = badges[item.key];
            const show = badge && (badge.count > 0 || (item.key !== "sends" && item.key !== "clubs"));
            return <NavLink key={item.key} href={item.href} className={`rail-link${badge?.attention ? " rail-attention" : ""}`} aria-current={item.key === page ? "page" : undefined}>{item.label}{show && <span className="count-badge">{badge.count}</span>}</NavLink>;
          })}</div>)}
        </nav>
        <div className="rail-section">
          <NavLink href="/live" className="rail-link">Live feed</NavLink>
          <NavLink href="/account" className="rail-link">Your account</NavLink>
        </div>
        <div className="rail-account"><span title={username}>{username}</span><AdminThemeToggle /><form action={logoutAction}><PendingButton className="text-button" pendingText="…">Sign out</PendingButton></form></div>
      </AdminRail>
      <main className="admin-main">
        <section className="admin-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{actions && <div className="heading-actions">{actions}</div>}</section>
        {notice && <Notice ok={notice.ok} error={notice.error} />}
        {children}
      </main>
    </div>
  );
}
