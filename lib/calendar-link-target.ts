import { createHash } from "node:crypto";
import type { AdminCalendarEvent } from "@/lib/admin-calendar";
import { validSchoolDate } from "@/lib/school-links";

export type CalendarLinkParams = { date?: string; event?: string; uid?: string; kind?: string; title?: string; view?: string };

export function calendarLinkTarget(events: AdminCalendarEvent[], params: CalendarLinkParams) {
  const date = validSchoolDate(params.date) ? params.date : undefined;
  const requested = Boolean(params.event || params.uid || params.kind || params.title);
  const selected = events.find(event => {
    if (params.uid && /^[a-f0-9]{64}$/.test(params.uid)) {
      const identity = event.kind === "imported" ? `${event.date}:${event.title}` : event.id;
      return createHash("sha256").update(identity).digest("hex") === params.uid;
    }
    if (params.event) return event.id === params.event;
    if (!date || event.date !== date) return false;
    if (params.kind === "lunch") return event.kind === "lunch";
    if (params.kind === "imported" && params.title) return event.kind === "imported" && event.title === params.title;
    return false;
  });
  return { date: selected?.date || date, eventId: selected?.id, unavailable: requested && !selected };
}
