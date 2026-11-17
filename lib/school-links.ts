import type { AdminCalendarEvent } from "@/lib/admin-calendar";

export function validSchoolDate(value: string | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value);
}

export function calendarItemLink(event: Pick<AdminCalendarEvent, "id" | "kind" | "date" | "title">) {
  const params = new URLSearchParams({ date: event.date });
  if (event.kind === "lunch") params.set("kind", "lunch");
  else if (event.kind === "imported") {
    // Imported UI IDs are positional; the date/title identity survives reordering.
    params.set("kind", "imported");
    params.set("title", event.title);
  } else params.set("event", event.id);
  return `/live/calendar?${params}`;
}

export function announcementLink(id: string) {
  return `/live?announcement=${encodeURIComponent(id)}#live-message-${encodeURIComponent(id)}`;
}

export function announcementTarget(url: string) {
  const value = new URL(url).searchParams.get("announcement");
  return value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : null;
}
