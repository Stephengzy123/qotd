import { DraftScope } from "@/components/draft";
import { NavLink } from "@/components/nav-link";
import { webhookOptions } from "@/lib/webhook-destinations";
import { ComposerDialog } from "@/components/composer-dialog";
import { requireRole } from "@/lib/auth";
import { dbReady } from "@/lib/db";
import { listAccounts } from "@/lib/accounts";
import { queueCounts, relativeDate } from "@/lib/admin-data";
import { getWebhookDetails } from "@/lib/webhook-details";
import { AdminShell } from "@/components/admin-shell";
import { QuickAnnouncement } from "@/components/quick-announcement";

export default async function AdminOverviewPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const session = await requireRole("admin");
  const params = await searchParams;
  const sql = await dbReady();
  const [counts, settingsRows, accounts, pending] = await Promise.all([
    queueCounts(),
    sql<{ mention_role_id: string | null; webhook_url_encrypted: string | null }[]>`select mention_role_id, webhook_url_encrypted from settings where singleton = true`,
    listAccounts(),
    sql<{ id: string; question: string; created_at: Date; question_type: string }[]>`select id, left(question, 180) as question, created_at, question_type from questions where status = 'pending' order by created_at limit 5`,
  ]);
  const settings = settingsRows[0] || { mention_role_id: null, webhook_url_encrypted: null };
  const ready = Boolean(settings.webhook_url_encrypted && settings.mention_role_id);
  const awaitingSetup = accounts.filter((account) => !account.has_password).length;
  const destinations = await webhookOptions();
  const quickProfile = await getWebhookDetails(settings.webhook_url_encrypted);

  const metrics = [
    ["Awaiting review", counts.pending, "pending"],
    ["Approved", counts.approved, "approved"],
    ["Sent this week", counts.sentWeek, "sends"],
    ["Failed this week", counts.failedWeek, "sends"],
  ] as const;
  return <AdminShell page="overview" username={session.username} title="Overview" notice={params}
    actions={<DraftScope name={`quick:${session.accountId ?? session.username}`}><ComposerDialog buttonLabel="Quick announcement" title="Quick announcement"><QuickAnnouncement destinations={destinations} roleId={settings.mention_role_id} avatarUrl={quickProfile.status === "connected" ? quickProfile.avatarUrl : null} /></ComposerDialog></DraftScope>}>
    <section className="metrics" aria-label="Queue summary">
      {metrics.map(([label, count, route]) => <NavLink key={label} href={`/admin/${route}`}><span>{label} ↗</span><strong>{count}</strong></NavLink>)}
    </section>
    <div className="overview-grid">
      <section className="panel">
        <div className="section-title"><h2>Oldest submissions</h2><NavLink href="/admin/pending">Review all →</NavLink></div>
        {pending.length ? pending.map(post => <NavLink className="overview-post" key={post.id} href={`/admin/pending#post-${post.id}`}>
          <small>{post.question_type} · {relativeDate(post.created_at)} PT</small>
          <span>{post.question}</span>
        </NavLink>) : <p className="empty-state">You’re caught up. New submissions will appear here.</p>}
      </section>
      <section className="panel">
        <h2>Workspace status</h2>
        <NavLink className="overview-post" href="/admin/settings"><small>Discord delivery</small>{ready ? "Configured" : "Finish setup →"}</NavLink>
        <NavLink className="overview-post" href="/admin/accounts"><small>Accounts</small>{accounts.length} total · {awaitingSetup} awaiting setup</NavLink>
        <NavLink className="overview-post" href="/admin/calendar"><small>Calendar</small>View school schedule →</NavLink>
      </section>
    </div>
  </AdminShell>;
}
