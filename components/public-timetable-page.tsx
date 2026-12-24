"use client";
import { NavLink } from "@/components/nav-link";
import { useAppearance } from "./appearance";


import { PersonalTimetableExport, PUBLIC_TIMETABLE_STORAGE_KEY } from "@/components/personal-timetable-export";

export function PublicTimetablePage({ adminStorageKey, adminClasses }: { adminStorageKey?: string; adminClasses?: Record<string, string> }) {
  const { control } = useAppearance();
  return <main className="live-shell live-feedback"><div className="live-feedback-inner live-timetable-inner">
    <div className="view-tools"><NavLink href="/live">← Live announcements</NavLink>{control}</div>
    <h1>My timetable</h1>
    <p>Add your classes for blocks A–H. The school rotation determines their order each day; school templates supply times, including Wednesdays and Flex Days.</p>
    <p><NavLink href="/live/calendar">View your daily schedule on the calendar</NavLink></p>
    <PersonalTimetableExport storageKey={PUBLIC_TIMETABLE_STORAGE_KEY} publicMode adminStorageKey={adminStorageKey} adminClasses={adminClasses} />
  </div></main>;
}
