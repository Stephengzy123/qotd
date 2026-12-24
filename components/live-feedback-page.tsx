"use client";
import { NavLink } from "@/components/nav-link";

import { useAppearance } from "./appearance";
import { IssueReportForm } from "@/components/issue-report-form";

export function LiveFeedbackPage({ category, context = "" }: { category: string; context?: string }) {
  const { control } = useAppearance();
  const suggestion = category === "suggestion";
  return <main className="live-shell live-feedback">
    <div className="live-feedback-inner">
      <div className="view-tools"><NavLink href="/live">← Live announcements</NavLink>{control}</div>
      <h1>{suggestion ? "Suggest a feature" : "Report an issue"}</h1>
      <p>{suggestion ? "What would make the announcements or calendar more useful for you?" : "Wrong dates, announcement corrections, menu issues, or anything else that needs our attention."}</p>
      <section className="panel"><IssueReportForm key={category} category={category} context={context} /></section>
    </div>
  </main>;
}
