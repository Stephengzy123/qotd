"use client";

import { useEffect } from "react";
import { useAppearance } from "./appearance";

export function AdminThemeToggle() {
  const { theme, control } = useAppearance();
  useEffect(() => {
    document.querySelector<HTMLElement>(".admin-frame, .app-shell")?.setAttribute("data-theme", theme);
  }, [theme]);
  return control;
}
