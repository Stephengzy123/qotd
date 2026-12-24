"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

// Warm common destinations immediately. Fetch other dynamic pages on intent.
export function NavLink({ href, ...props }: ComponentProps<typeof Link>) {
  const [intent, setIntent] = useState(false);
  const frequent = href === "/live" || href === "/live/calendar" || href === "/live/timetable";
  const warm = () => setIntent(true);
  return <Link href={href} prefetch={frequent || intent ? true : null}
    onFocus={warm} onMouseEnter={warm} onTouchStart={warm} {...props} />;
}
