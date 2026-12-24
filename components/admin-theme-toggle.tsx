"use client";

import { useAppearance } from "./appearance";

export function AdminThemeToggle() {
  return useAppearance().control;
}
