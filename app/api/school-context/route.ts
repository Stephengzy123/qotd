import { calendarItemLink, announcementLink } from "@/lib/school-links";
import { loadPublicCalendar } from "@/lib/admin-calendar";
import { getLiveMessages } from "@/lib/live-messages";
import { publicTimetableConfig } from "@/lib/public-data";
import { rotationForDate, scheduleForDate } from "@/lib/timetable";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

// This is the same public boundary as /live and the public calendar exports.
// Never use loadAdminCalendar, private timetable tokens, or hidden messages here.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Vancouver" });
  const from = params.get("from") || today;
  const to = params.get("to") || from;
  const resource = params.get("resource") || "all";
  const search = (params.get("search") || "").trim();
  if (!validDate(from) || !validDate(to) || from > to || Date.parse(to) - Date.parse(from) > 30 * 86400_000 ||
    !["all", "lunch", "schedule", "events", "announcements"].includes(resource) || search.length > 100 || /[\x00-\x1f\x7f]/.test(search)) {
    return Response.json({ error: "Use valid from/to dates spanning at most 31 days, a supported resource, and search of at most 100 characters." }, { status: 400 });
  }
  try {
    const wantsCalendar = resource !== "announcements";
    const wantsSchedule = resource === "all" || resource === "schedule";
    const [calendar, timetable, live] = await Promise.all([
      wantsCalendar ? loadPublicCalendar(from, to, true) : Promise.resolve([]),
      wantsSchedule ? publicTimetableConfig() : Promise.resolve(null),
      resource === "all" || resource === "announcements" ? getLiveMessages("all", null, null, false, search) : Promise.resolve(null),
    ]);
    const imported = calendar.filter(event => event.kind === "imported");
    const days = [];
    if (timetable) {
      for (let date = from; date <= to;) {
        const rotation = rotationForDate(imported, date);
        days.push({ date, url: `/live/calendar?date=${date}&view=day`, rotation, periods: scheduleForDate(timetable, date, rotation?.letters || null) });
        date = new Date(Date.parse(date) + 86400_000).toISOString().slice(0, 10);
      }
    }
    return Response.json({
      version: 1,
      timezone: "America/Vancouver",
      range: { from, to },
      generatedAt: new Date().toISOString(),
      ...(resource === "all" || resource === "events" ? { events: calendar.filter(event => event.kind !== "lunch").map(event => ({
        id: event.id, url: calendarItemLink(event), date: event.date, endDate: event.endDate, title: event.title, kind: event.kind, details: event.details,
      })) } : {}),
      ...(resource === "all" || resource === "lunch" ? { menus: calendar.filter(event => event.kind === "lunch").map(event => ({ date: event.date, url: calendarItemLink(event), items: event.items || [] })) } : {}),
      ...(timetable ? { days } : {}),
      ...(live ? { messages: live.messages.map(message => ({ id: message.id, url: announcementLink(message.id), message: message.message, sentAt: message.sentAt, type: message.type })), hasMoreMessages: live.hasMore } : {}),
    }, { headers: { "Cache-Control": search ? "no-store" : "public, max-age=0, s-maxage=30" } });
  } catch {
    return Response.json({ error: "School information is temporarily unavailable. Try again shortly." }, {
      status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "60" },
    });
  }
}
