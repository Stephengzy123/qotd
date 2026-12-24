import { QueueBrowser } from "@/components/queue-browser";
import { dbReady } from "@/lib/db";
import { addDays, displayPacificDateTime, displayScheduledDate, scheduledDateValue } from "@/lib/qotd";
import { AnnouncementPreview } from "@/components/announcement-preview";
import { DiscordMarkdown } from "@/components/discord-preview";
import { MessagePreview } from "@/components/message-preview";

type Queued = { id: string; question: string; question_type: string; event_title: string | null; event_occurrence_date: string | Date | null; event_occurrence_end_date: string | Date | null; scheduled_date: string | Date; days_early: number; send_schedule_mode: "auto" | "disabled" | "exact"; send_at: Date | string | null };
type Sent = { id: string; message: string; created_at: Date };

export async function ContributorAnnouncements({ announcementTemplate, eventTemplate }: { announcementTemplate: string; eventTemplate: string }) {
  const sql = await dbReady();
  const [queued, sent] = await Promise.all([
    sql<Queued[]>`select id, question, question_type, event_title, event_occurrence_date, event_occurrence_end_date, scheduled_date, days_early, send_schedule_mode, send_at
      from questions where status = 'approved' and scheduled_date is not null
      order by scheduled_date asc, created_at asc`,
    sql<Sent[]>`select id, message, created_at from dispatches where success = true order by created_at desc limit 50`,
  ]);
  return <section id="existing-announcements" className="section-block">
    <div className="section-title"><h2>Check before submitting</h2></div>
    <p>Review the announcements below and use Preview to read the full message. Only submit something that is not already covered.</p>
    <h3>To be sent ({queued.length})</h3>
    {queued.length ? <QueueBrowser className="approved-list" items={queued.map(item => ({ kind: item.question_type, text: [item.event_title, item.question].join(" ") }))}>{queued.map((item, index) => {
      const date = scheduledDateValue(item.scheduled_date);
      const event = item.question_type === "event";
      const reminder = item.question_type === "reminder";
      const publishDate = event || reminder ? date : date ? addDays(date, -(Number(item.days_early) + 1)) : null;
      const occurs = scheduledDateValue(item.event_occurrence_date);
      const occurrenceEnd = scheduledDateValue(item.event_occurrence_end_date);
      const occurrenceLabel = occurs ? `${displayScheduledDate(occurs)}${occurrenceEnd && occurrenceEnd !== occurs ? ` – ${displayScheduledDate(occurrenceEnd)}` : ""}` : "on an unset date";
      const schedule = item.send_schedule_mode === "disabled" ? "Automatic sending is disabled" : item.send_schedule_mode === "exact" ? `Sends ${displayPacificDateTime(item.send_at)} · exact time` : `${event ? `Occurs ${occurrenceLabel}` : reminder ? "Reminder" : `For ${displayScheduledDate(item.scheduled_date)}`} · sends ${publishDate ? displayScheduledDate(publishDate) : "on its selected date"} during the 6 PM Pacific hour`;
      return <article className="approved-row" key={item.id}>
        <span className="queue-number">{index + 1}</span>
        <div><strong className={`scheduled-label${item.send_schedule_mode === "disabled" ? " schedule-disabled" : ""}`}>{schedule}</strong>
          {item.event_title && <h3 className="approved-title">{item.event_title}</h3>}
          <p className="message-excerpt">{item.question}</p></div>
        <MessagePreview title="Scheduled message"><AnnouncementPreview type={event ? "event" : reminder ? "reminder" : "announcement"} announcement={item.question} eventTitle={item.event_title || ""} scheduledDate={date || ""} announcementTemplate={announcementTemplate} eventTemplate={eventTemplate} /></MessagePreview>
      </article>;
    })}</QueueBrowser> : <div className="empty-state compact">No announcements are currently scheduled.</div>}
    <h3 className="sent-list-heading">Recently sent</h3>
    <p className="hint">Latest 50 successful sends.</p>
    {sent.length ? <QueueBrowser className="approved-list" items={sent.map(item => ({ text: item.message }))}>{sent.map((item, index) => <article className="approved-row" key={item.id}>
      <span className="queue-number">{index + 1}</span>
      <div><strong className="scheduled-label">Sent {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles", timeZoneName: "short" }).format(new Date(item.created_at))}</strong><p className="message-excerpt">{item.message}</p></div>
      <MessagePreview title="Sent message"><div className="discord-preview"><DiscordMarkdown value={item.message} /></div></MessagePreview>
    </article>)}</QueueBrowser> : <div className="empty-state compact">No announcements have been sent yet.</div>}
  </section>;
}
