"use client";


import { useEffect, useState } from "react";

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

  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const syncDevice = () => {
      const saved = read();
      setPreference(saved);
      document.documentElement.dataset.theme = saved === "system" ? (media.matches ? "dark" : "light") : saved;
    };
    const syncTabs = (event: StorageEvent) => {
      if (!event.key || event.key === key) syncDevice();
    };
    syncDevice();
    media.addEventListener("change", syncDevice);
    window.addEventListener("storage", syncTabs);
    return () => {
      media.removeEventListener("change", syncDevice);
      window.removeEventListener("storage", syncTabs);
    };
  }, []);

  const control = <select className="appearance" aria-label="Appearance" value={preference} onChange={event => {
    const choice = event.target.value as Preference;
    setPreference(choice);
    document.documentElement.dataset.theme = choice === "system"
      ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : choice;
    try { localStorage.setItem(key, choice); } catch { /* Keep this page usable. */ }
  }}>
    <option value="system">Auto</option>
    <option value="light">Light</option>
    <option value="dark">Dark</option>
  </select>;
  return { control };
}
