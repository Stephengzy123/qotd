"use client";
import { useAppearance } from "./appearance";

import type { ReactNode } from "react";

export function LiveThemeShell({ children }: { children: ReactNode }) {
  useAppearance();
  return <main className="live-shell live-feedback live-history">{children}</main>;
}
