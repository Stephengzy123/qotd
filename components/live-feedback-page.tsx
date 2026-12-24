"use client";
import { WorkspacePage } from "./channel-workspace";
import { IssueReportForm } from "@/components/issue-report-form";

export function LiveFeedbackPage({ category, context = "" }: { category: string; context?: string }) {
  const suggestion = category === "suggestion";
  return <WorkspacePage title={suggestion ? "Suggest a feature" : "Report an issue"} className="live-feedback">
    <p>{suggestion ? "What would make the announcements or calendar more useful for you?" : "Wrong dates, announcement corrections, menu issues, or anything else that needs our attention."}</p>
    <section className="panel"><IssueReportForm key={category} category={category} context={context} /></section>
  </WorkspacePage>;
}
