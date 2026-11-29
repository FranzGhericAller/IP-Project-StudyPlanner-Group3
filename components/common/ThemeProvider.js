"use client";
// ============================================================================
// components/common/ThemeProvider.js
// Dark mode on/off for the whole app.
//
// How dark mode works here:
//   - Tailwind's `dark:` classes apply when <html> has class="dark"
//     (set up in app/globals.css).
//   - A tiny script in app/layout.js adds that class BEFORE the page paints,
//     using the choice saved in localStorage (or the computer's setting).
//   - This provider gives pages a setDarkMode(true/false) function that flips
//     the class and remembers the choice. The Settings page also saves it to
//     the database (users.darkMode) so it follows you to other devices.
//
// Usage in a client component:  const { setDarkMode } = useTheme();
// ============================================================================
import { createContext, useContext } from "react";

const ThemeContext = createContext(null);

function setDarkMode(isDark) {
  const value = Boolean(isDark);
  document.documentElement.classList.toggle("dark", value); // add or remove class="dark"
  try {
    localStorage.setItem("theme", value ? "dark" : "light");
  } catch {
    // storage blocked (private mode): dark mode still works until the page is closed
  }
}

// The value never changes, so it is created once, outside the component.
const value = { setDarkMode };

export function ThemeProvider({ children }) {
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
