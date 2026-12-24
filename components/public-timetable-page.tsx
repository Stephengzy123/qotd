"use client";
import { useAppearance } from "./appearance";


import { PersonalTimetableExport, PUBLIC_TIMETABLE_STORAGE_KEY } from "@/components/personal-timetable-export";

export function PublicTimetablePage({ adminStorageKey, adminClasses }: { adminStorageKey?: string; adminClasses?: Record<string, string> }) {
  const { theme, control } = useAppearance();
  return <main className="live-shell live-feedback" data-theme={theme}><div className="live-feedback-inner live-timetable-inner">
    <div className="view-tools"><a href="/live">← Live announcements</a>{control}</div>
    <h1>My timetable</h1>
    <p>Add your classes for blocks A–H. The school rotation determines their order each day; school templates supply times, including Wednesdays and Flex Days.</p>
    <p><a href="/live/calendar">View your daily schedule on the calendar</a></p>
    <PersonalTimetableExport storageKey={PUBLIC_TIMETABLE_STORAGE_KEY} publicMode adminStorageKey={adminStorageKey} adminClasses={adminClasses} />
  </div></main>;
}
