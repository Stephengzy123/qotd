"use client";
import { NavLink } from "@/components/nav-link";
import { WorkspacePage } from "./channel-workspace";
import { PersonalTimetableExport, PUBLIC_TIMETABLE_STORAGE_KEY } from "@/components/personal-timetable-export";

export function PublicTimetablePage({ adminStorageKey, adminClasses }: { adminStorageKey?: string; adminClasses?: Record<string, string> }) {
  return <WorkspacePage title="My timetable" className="live-feedback timetable-view">
    <p>Add your classes for blocks A–H. The school rotation determines their order each day; school templates supply times, including Wednesdays and Flex Days.</p>
    <p><NavLink href="/live/calendar">View your daily schedule on the calendar</NavLink></p>
    <PersonalTimetableExport storageKey={PUBLIC_TIMETABLE_STORAGE_KEY} publicMode adminStorageKey={adminStorageKey} adminClasses={adminClasses} />
  </WorkspacePage>;
}
