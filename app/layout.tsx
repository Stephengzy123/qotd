import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--font-manrope", display: "swap" });

export const metadata: Metadata = {
  title: "Announcement Handler",
  description: "Collect, review, and schedule Discord announcements.",
};

// Execute before the body is parsed, including on direct visits to dynamic routes.
const initialTheme = `(function(){
  var preference;
  try { preference = localStorage.getItem("announcement-live-theme") || localStorage.getItem("announcement-admin-theme"); } catch {}
  var dark = preference === "dark" || (preference !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={manrope.variable} suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: initialTheme }} /></head>
    <body>{children}</body></html>;
}
