"use client";

import { useEffect, useState, type ReactNode } from "react";

type Preference = "system" | "light" | "dark";
const key = "announcement-live-theme";

function read(): Preference {
  try {
    const saved = localStorage.getItem(key) ?? localStorage.getItem("announcement-admin-theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* Use the device preference if storage is blocked. */ }
  return "system";
}

export function useAppearance() {
  const [preference, setPreference] = useState<Preference>("system");
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const syncDevice = () => setDark(media.matches);
    const syncTabs = (event: StorageEvent) => {
      if (!event.key || event.key === key) setPreference(read());
    };
    setPreference(read());
    syncDevice();
    media.addEventListener("change", syncDevice);
    window.addEventListener("storage", syncTabs);
    return () => {
      media.removeEventListener("change", syncDevice);
      window.removeEventListener("storage", syncTabs);
    };
  }, []);
  const theme = preference === "system" ? dark ? "dark" : "light" : preference;
  const control = <select className="appearance" aria-label="Appearance" value={preference} onChange={event => {
    const choice = event.target.value as Preference;
    setPreference(choice);
    try { localStorage.setItem(key, choice); } catch { /* Keep this page usable. */ }
  }}>
    <option value="system">Auto</option>
    <option value="light">Light</option>
    <option value="dark">Dark</option>
  </select>;
  return { theme, control };
}

export function CalendarFrame({ embedded, children }: { embedded: boolean; children: ReactNode }) {
  const { theme, control } = useAppearance();
  return <main data-theme={theme} className={embedded ? "public-calendar-page public-calendar-embed" : "public-calendar-page"}>
    {!embedded && <header className="public-calendar-heading">
      <div><a href="/live" className="back-channel">← Live announcements</a><h1>School calendar</h1></div>
      <div className="public-calendar-actions"><a className="secondary" href="/live/timetable">My timetable</a>{control}</div>
    </header>}
    {children}
  </main>;
}
