"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";

// Submit imperatively: React's automatic action-form reset would otherwise
// erase uncontrolled fields (notes, confirmations, destinations) on errors.
export function AnnouncementForm({ action, className, children }: {
  action: (data: FormData) => Promise<{ error: string } | void>;
  className?: string;
  children: ReactNode;
}) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(form, submitter);
    const announcement = String(data.get("announcement") || "").trim();
    if (announcement.length < 8 || announcement.length > 1500) {
      setError("Announcements must be between 8 and 1,500 characters, including Discord formatting. Your draft is still here.");
      form.querySelector<HTMLElement>('[contenteditable="true"], textarea[name="announcement"]:not([aria-hidden="true"])')?.focus();
      return;
    }
    setError("");
    startTransition(async () => {
      try {
        const result = await action(data);
        if (result?.error) setError(result.error);
      } catch (cause) {
        unstable_rethrow(cause);
        setError("We couldn’t confirm that your announcement was saved. Your draft is still here. Check the list before trying again.");
      }
    });
  }

  return <form onSubmit={submit} className={className} aria-busy={pending}>
    <fieldset disabled={pending} className="announcement-form-fields">{children}</fieldset>
    {pending && <p role="status" className="inline-feedback">Saving announcement…</p>}
    {error && <p role="alert" className="send-error">{error}</p>}
  </form>;
}
