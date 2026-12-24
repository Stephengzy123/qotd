"use client";
import { Children, useState, type ReactNode } from "react";

export function QueueBrowser({ items, children, className = "approved-list" }: {
  items: { text: string; kind?: string }[];
  children: ReactNode;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const term = query.trim().toLowerCase();
  const rows = Children.toArray(children).filter((_, i) =>
    (!kind || items[i].kind === kind) && items[i].text.toLowerCase().includes(term));
  return <>
    <div className="queue-tools">
      <input aria-label="Search this list" type="search" placeholder="Search announcements…" value={query} onChange={e => setQuery(e.target.value)} />
      {items.some(item => item.kind) && <select aria-label="Post type" value={kind} onChange={e => setKind(e.target.value)}>
        <option value="">All types</option><option value="announcement">Daily</option>
        <option value="event">Events</option><option value="reminder">Reminders</option>
      </select>}
      <span role="status">{rows.length} of {items.length}</span>
      {(kind || query) && <button className="text-button" onClick={() => { setQuery(""); setKind(""); }}>Clear</button>}
    </div>
    {rows.length ? <div className={className}>{rows}</div> : <p className="empty-state">No posts match these filters.</p>}
  </>;
}
