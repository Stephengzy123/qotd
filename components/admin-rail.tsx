"use client";
import { useRef, useState, type ReactNode } from "react";
import { ModeBrand } from "@/components/mode-badge";

export function AdminRail({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return <header className="admin-rail" data-open={open}
    onKeyDown={event => {
      if (event.key === "Escape" && open) { setOpen(false); trigger.current?.focus(); }
    }}
    onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <ModeBrand mode="admin" href="/admin" />
    <button ref={trigger} type="button" className="rail-trigger" aria-expanded={open} aria-controls="admin-links" onClick={() => setOpen(!open)}>{open ? "Close ×" : "☰ Menu"}</button>
    <div id="admin-links">{children}</div>
  </header>;
}
