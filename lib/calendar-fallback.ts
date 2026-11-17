import "server-only";
import { dbReady } from "@/lib/db";
import { calendarHeading, getCalendarByDate } from "@/lib/calendar";
import { displayScheduledDate } from "@/lib/qotd";
import { removePings } from "@/lib/live-text";

// Successful publication and the unique date claim are the same database write.
// Hiding a fallback does not make it eligible to be published again.
// An announcement sent on an earlier day (or still waiting in Approved) does
// not replace this evening's rotation reminder.
export async function sendCalendarFallback(scheduledDate: string, localDate: string) {
  const sql = await dbReady();
  const existing = await sql`
    select d.id from dispatches d join questions q on q.id = d.question_id
      where q.question_type = 'announcement' and q.scheduled_date = ${scheduledDate}
        and d.success = true
        and d.created_at >= ((${localDate}::date + time '18:00') at time zone 'America/Los_Angeles')
        and d.created_at < ((${localDate}::date + interval '1 day') at time zone 'America/Los_Angeles')
    union all
    select id from dispatches where calendar_fallback_date = ${scheduledDate}
    limit 1
  `;
  if (existing.length) {
    console.info("[calendar-fallback] skipped", JSON.stringify({ scheduledDate, reason: "already_published_this_evening", dispatchId: existing[0].id }));
    return null;
  }
  const settings = (await sql`select calendar_feed_url_encrypted from settings where singleton = true`)[0];
  if (!settings?.calendar_feed_url_encrypted) {
    console.info("[calendar-fallback] skipped", JSON.stringify({ scheduledDate, reason: "calendar_feed_not_configured" }));
    return null;
  }
  const titles = await getCalendarByDate(settings.calendar_feed_url_encrypted as string, scheduledDate);
  if (!titles.length) {
    console.info("[calendar-fallback] skipped", JSON.stringify({ scheduledDate, reason: "no_calendar_entries" }));
    return null;
  }
  const message = removePings(`# <:sgs:1372767087612657724> Block Rotation for ${displayScheduledDate(scheduledDate)}\n\n${calendarHeading(titles)}`);
  const rows = await sql`
    insert into dispatches (local_date, mode, message, success, question_type, destination, calendar_fallback_date)
    select ${localDate}, 'scheduled', ${message}, true, 'announcement', 'live', ${scheduledDate}::date
    where not exists (
      select 1 from dispatches d join questions q on q.id = d.question_id
      where q.question_type = 'announcement' and q.scheduled_date = ${scheduledDate}
        and d.success = true
        and d.created_at >= ((${localDate}::date + time '18:00') at time zone 'America/Los_Angeles')
        and d.created_at < ((${localDate}::date + interval '1 day') at time zone 'America/Los_Angeles')
    )
    on conflict (calendar_fallback_date) do nothing
    returning id
  `;
  return rows[0] ? { dispatchId: rows[0].id as string } : null;
}
