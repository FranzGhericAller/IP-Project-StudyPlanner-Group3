// ============================================================================
// app/layout.js  -  the ROOT layout
// Wraps EVERY page. Sets the <html> and <body>, the font, and dark mode.
//
// Folder guide for app/ (Next.js "App Router": folders = URLs):
//   (auth)/   -> /login, /register          (for logged-out users)
//   (app)/    -> /, /today, /progress, ...  (logged-in users only)
//   api/      -> our REST API, /api/...
// A folder name in (brackets) groups pages WITHOUT adding to the URL.
// ============================================================================
import "./globals.css";
import { Inter } from "next/font/google";
import { ThemeProvider } from "@/components/common/ThemeProvider";

// Next.js downloads the Inter font at build time and serves it from our own
// server, so the browser never has to contact Google Fonts.
const inter = Inter({ subsets: ["latin"] });

export const metadata = {
  title: "Study Planner",
  description: "Plan your study week: tasks, calendar, study time and resources.",
};

// Runs in the browser BEFORE the page is painted. It turns dark mode on right
// away (saved choice, or the computer's setting), so dark-mode users never see
// a white flash while the page loads.
const themeInitScript = `
  try {
    var saved = localStorage.getItem("theme");
    var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    var isDark = saved !== null ? saved === "dark" : prefersDark;
    if (isDark) document.documentElement.classList.add("dark");
  } catch (e) {}
`;

export default function RootLayout({ children }) {
  return (
    // suppressHydrationWarning: the script above may add class="dark" before
    // React loads, which would otherwise show a harmless warning.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={inter.className}>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
