import "server-only";

import { dbReady } from "@/lib/db";
import { writeScheduleHint } from "@/lib/shared-cache";

// Match qotd.pacificParts: delivery follows U.S. Pacific time, which now
// differs from Vancouver in winter. Using different zones can sleep past sends.
function pacificDeliveryOnDay(now: Date, targetHour: number, dayOffset = 0) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (name: string) => parts.find(item => item.type === name)!.value;
  const day = new Date(`${part("year")}-${part("month")}-${part("day")}T18:00:00Z`);
  day.setUTCDate(day.getUTCDate() + dayOffset);
  const hour = Number(new Intl.DateTimeFormat("en", { timeZone: "America/Los_Angeles", hour: "2-digit", hourCycle: "h23" }).format(day));
  return day.getTime() + (targetHour - hour) * 3600_000;
}

export function nextPacificDelivery(now: Date, targetHour = 18) {
  const today = pacificDeliveryOnDay(now, targetHour);
  return today > now.getTime() ? today : pacificDeliveryOnDay(now, targetHour, 1);
}

// A cache hint may save database reads only after this daily window has been
// checked. An old or malformed hint must never suppress the 6 AM/6 PM wake-up.
export function scheduleHintCanSkip(hint: { nextCheckAt: number | null; checkedAt?: number | null }, now: Date) {
  if (!hint.nextCheckAt || hint.nextCheckAt <= now.getTime() || !hint.checkedAt || !Number.isFinite(hint.checkedAt) || hint.checkedAt > now.getTime()) return false;
  const latestWindow = Math.max(...[6, 18].map(hour => {
    const today = pacificDeliveryOnDay(now, hour);
    return today <= now.getTime() ? today : pacificDeliveryOnDay(now, hour, -1);
  }));
  return hint.checkedAt >= latestWindow;
}

export async function rememberNextDelivery(revision: string | null, now: Date, retry = false) {
  if (!revision) return;
  const sql = await dbReady();
  const row = (await sql<{ next_exact: Date | null }[]>`
    select min(send_at) as next_exact from questions
    where status = 'approved' and scheduled_date is not null and send_schedule_mode = 'exact'`)[0];
  const exact = row?.next_exact ? new Date(row.next_exact).getTime() : Infinity;
  const nextExact = exact <= now.getTime() ? now.getTime() + 10 * 60_000 : exact;
  const nextCheckAt = Math.min(nextPacificDelivery(now), nextPacificDelivery(now, 6), nextExact, retry ? now.getTime() + 10 * 60_000 : Infinity);
  await writeScheduleHint(revision, nextCheckAt, now.getTime());
}
