import type { Metadata } from "next";
import { AdminCalendar } from "@/components/admin-calendar";
import { PublicCalendarWithTimetable } from "@/components/public-calendar-with-timetable";
import { CalendarSubscriptions } from "@/components/calendar-subscriptions";
import { loadPublicCalendar } from "@/lib/admin-calendar";
import { pacificParts } from "@/lib/qotd";
import { rotationForDate, scheduleForDate } from "@/lib/timetable";
import { publicTimetableConfig } from "@/lib/public-data";
import { calendarLinkTarget, type CalendarLinkParams } from "@/lib/calendar-link-target";
import { validSchoolDate } from "@/lib/school-links";
import "./calendar.css";

export const metadata: Metadata = { title: "School Calendar | Live Announcements" };
export const dynamic = "force-dynamic";

export default async function PublicCalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const params = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, typeof value === "string" ? value : undefined])) as CalendarLinkParams & { embed?: string };
  const embedded = params.embed === "1";
  const today = pacificParts().localDate;
  const focusDate = validSchoolDate(params.date) ? params.date : today;
  const year = Number(focusDate.slice(0, 4)) - (Number(focusDate.slice(5, 7)) < 8 ? 1 : 0);
  const start = `${year}-08-01`, end = `${year + 1}-07-31`;
  const events = await loadPublicCalendar(start, end);
  const target = calendarLinkTarget(events, params);
  const linkProps = { initialDate: target.date, initialEventId: target.eventId, initialView: params.view === "day" ? "day" as const : "month" as const };
  let timetable: Record<string, ReturnType<typeof scheduleForDate>> = {};
  if (!embedded) {
    const config = await publicTimetableConfig();
    const imported = events.filter(event => event.kind === "imported");
    timetable = Object.fromEntries([...new Set(imported.map(event => event.date))].map(date => [date, scheduleForDate(config, date, rotationForDate(imported, date)?.letters || null)]));
  }
  return <main className={`public-calendar-page${embedded ? " public-calendar-embed" : ""}`}>
    {!embedded && <header className="public-calendar-heading"><div><h1>School calendar</h1><p>Block rotations, upcoming events, and Senior School lunch menus. Use Day view for your class schedule.</p></div><div className="public-calendar-actions"><a className="secondary" href="/live/timetable">My timetable</a><a className="secondary" href="/live">Back to live announcements</a></div></header>}
    {target.unavailable && <p role="status">This calendar item is unavailable or no longer public. You can browse the calendar below.</p>}
    {embedded ? <AdminCalendar key={`${focusDate}:${target.eventId || ""}`} {...linkProps} events={events} today={today} rangeStart={start} rangeEnd={end} /> : <PublicCalendarWithTimetable key={`${focusDate}:${target.eventId || ""}:${params.view || ""}`} {...linkProps} events={events} today={today} rangeStart={start} rangeEnd={end} timetable={timetable} />}
    {!embedded && <p className="row-buttons"><a href="/live/report?category=calendar">Report a calendar issue</a><a href="/live/suggest">Suggest a feature</a></p>}
    {!embedded && <CalendarSubscriptions />}
  </main>;
}
