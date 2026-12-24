"use client";
import { useAppearance } from "./appearance";

import type { ReactNode } from "react";

export function LiveThemeShell({ children }: { children: ReactNode }) {
  const { theme } = useAppearance();
  return <main className="live-shell live-feedback live-history" data-theme={theme}>{children}</main>;
}
