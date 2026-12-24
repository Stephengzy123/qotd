import { NavLink } from "@/components/nav-link";
import { WorkspacePage } from "@/components/channel-workspace";
import type { Metadata } from "next";
import { AdminCalendar } from "@/components/admin-calendar";
import { PublicCalendarWithTimetable } from "@/components/public-calendar-with-timetable";
import { CalendarSubscriptions } from "@/components/calendar-subscriptions";
import { loadPublicCalendar } from "@/lib/admin-calendar";
import { pacificParts } from "@/lib/qotd";
import { rotationForDate, scheduleForDate } from "@/lib/timetable";
import { publicTimetableConfig } from "@/lib/public-data";
import "./calendar.css";

export const metadata: Metadata = { title: "School Calendar | Live Announcements" };
export const dynamic = "force-dynamic";

export default async function PublicCalendarPage({ searchParams }: { searchParams: Promise<{ embed?: string }> }) {
  const embedded = (await searchParams).embed === "1";
  const today = pacificParts().localDate;
  const year = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 8 ? 1 : 0);
  const start = `${year}-08-01`, end = `${year + 1}-07-31`;
  const events = await loadPublicCalendar(start, end);
  let timetable: Record<string, ReturnType<typeof scheduleForDate>> = {};
  if (!embedded) {
    const config = await publicTimetableConfig();
    const imported = events.filter(event => event.kind === "imported");
    timetable = Object.fromEntries([...new Set(imported.map(event => event.date))].map(date => [date, scheduleForDate(config, date, rotationForDate(imported, date)?.letters || null)]));
  }
  if (embedded) return <main className="public-calendar-page public-calendar-embed"><AdminCalendar events={events} today={today} rangeStart={start} rangeEnd={end} /></main>;
  return <WorkspacePage title="School calendar" className="public-calendar-page" actions={<NavLink className="live-pill" href="/live/timetable">My timetable</NavLink>}>
    <PublicCalendarWithTimetable events={events} today={today} rangeStart={start} rangeEnd={end} timetable={timetable} />
    <p className="row-buttons"><NavLink href="/live/report?category=calendar">Report a calendar issue</NavLink><NavLink href="/live/suggest">Suggest a feature</NavLink></p>
    <CalendarSubscriptions />
  </WorkspacePage>;
}
