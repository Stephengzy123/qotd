"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { NavLink } from "./nav-link";
import { useAppearance } from "./appearance";

export const FILTERS = [
  { value: "all", label: "Everything" },
  { value: "announcement", label: "Daily" },
  { value: "event", label: "Events" },
  { value: "reminder", label: "Reminders" },
  { value: "human", label: "Human posts" },
];
const sections = [
  { title: "School", links: [["/live/calendar", "Calendar"], ["/live/timetable", "My timetable"]] },
  { title: "Help", links: [["/live/report", "Report an issue"], ["/live/suggest", "Suggest a feature"], ["/update-history", "What’s new"]] },
];
const ChannelContext = createContext<{
  filter: string; setFilter: (filter: string) => void;
  searchRequested: boolean; finishSearchRequest: () => void;
} | null>(null);

export function useChannel() {
  const channel = useContext(ChannelContext);
  if (!channel) throw new Error("Missing live workspace");
  return channel;
}

export function ChannelWorkspace({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [filter, select] = useState("all");
  const [searchRequested, requestSearch] = useState(false);
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const rail = useRef<HTMLElement>(null);
  const feed = path === "/live";
  useLayoutEffect(() => {
    try {
      const last = sessionStorage.getItem("live-channel");
      if (last && FILTERS.some(item => item.value === last)) select(last);
    } catch { /* Keep the current in-memory selection. */ }
  }, []);
  function setFilter(next: string) {
    select(next);
    try { sessionStorage.setItem("live-channel", next); } catch {}
  }
  function goToFeed(next?: string) {
    if (next) setFilter(next);
    requestSearch(!next);
    setOpen(false);
    if (!feed) router.push("/live");
  }
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    rail.current?.querySelector("a")?.focus();
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") { setOpen(false); menu.current?.focus(); }
    }
    const desktop = matchMedia("(min-width: 960px)");
    const close = () => setOpen(false);
    desktop.addEventListener("change", close);
    document.addEventListener("keydown", escape);
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return <ChannelContext.Provider value={{ filter, setFilter, searchRequested, finishSearchRequest: () => requestSearch(false) }}>
    <div className="live-shell channel-workspace" data-open={open}>
      <button type="button" ref={menu} className="workspace-menu" aria-expanded={open} aria-controls="channel-navigation" aria-label="Open navigation" onClick={() => setOpen(true)}>☰</button>
      {open && <button className="workspace-shade" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <nav ref={rail} className="channel-nav" id="channel-navigation" aria-label="Announcements" onClick={event => {
        if ((event.target as HTMLElement).closest("a")) setOpen(false);
      }}>
        <NavLink className="channel-home" href="/live"><span aria-hidden="true" />Announcements</NavLink>
        <button className="channel-find" onClick={() => goToFeed()}>Search messages <kbd>/</kbd></button>
        <h2>Channels</h2>
        {FILTERS.map(item => <button key={item.value} aria-pressed={feed && filter === item.value} onClick={() => goToFeed(item.value)}>
          <span aria-hidden="true">#</span>{item.label}
        </button>)}
        {sections.map(section => <div className="nav-section" key={section.title}>
          <h2>{section.title}</h2>
          {section.links.map(([href, label]) => <NavLink key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</NavLink>)}
        </div>)}
        <NavLink className="channel-account" href="/">Open workspace ↗</NavLink>
      </nav>
      <div className="workspace-content" inert={open || undefined}>{children}</div>
    </div>
  </ChannelContext.Provider>;
}

export function WorkspacePage({ title, children, actions, className = "" }: {
  title: string; children: ReactNode; actions?: ReactNode; className?: string;
}) {
  const { control } = useAppearance();
  return <main className={`workspace-page ${className}`}>
    <header className="live-header"><div className="live-header-row">
      <div className="live-identity"><h1>{title}</h1></div>
      <div className="workspace-actions">{actions}{control}</div>
    </div></header>
    <div className="workspace-scroll">
      <div className="workspace-inner">{children}</div>
    </div>
  </main>;
}
