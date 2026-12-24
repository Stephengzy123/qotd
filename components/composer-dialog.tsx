"use client";
import { useDraft } from "@/components/draft";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

type ComposerDialogProps = {
  minimizable?: boolean;
  buttonLabel: string;
  title: string;
  description?: string;
  className?: string;
  children: ReactNode;
};

// Opens a full-width overlay holding a server-action form. The form itself is
// rendered by the server page and passed in as children.
export function ComposerDialog({ minimizable, buttonLabel, title, description, className = "primary", children }: ComposerDialogProps) {
  const draft = useDraft();
  const dialog = useRef<HTMLDialogElement>(null);
  const [paused, setPaused] = useState(false);
  const dirty = useRef(false);
  const titleId = useId();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Keep the page behind the overlay from scrolling while it is open.
    document.body.classList.toggle("dialog-open", open);
    return () => document.body.classList.remove("dialog-open");
  }, [open]);

  function close() {
    if (dirty.current && (!draft || draft.warning) && !window.confirm("Your changes may not be saved. Close anyway?")) return;
    dirty.current = false;
    setPaused(false);
    dialog.current?.close();
  }

  return <>
    <button type="button" className={className} onClick={() => { setPaused(false); setOpen(true); dialog.current?.showModal(); }}>{paused || draft?.record ? "Resume draft" : buttonLabel}</button>
    <dialog ref={dialog} onInputCapture={() => { dirty.current = true; }} className="composer-dialog" aria-labelledby={titleId} onClose={() => setOpen(false)} onCancel={(event) => { event.preventDefault(); close(); }}>
      <div className="composer-dialog-header">
        <div><h2 id={titleId}>{title}</h2>{description && <p className="hint">{description}</p>}</div>
        <div className="dialog-tools">
          {minimizable && <button type="button" className="secondary" onClick={() => { setPaused(true); dialog.current?.close(); }}>Minimize</button>}
          <button type="button" className="text-button" onClick={close} aria-label="Close">Close ×</button>
        </div>
      </div>
      {(open || paused) && children}
    </dialog>
  </>;
}
