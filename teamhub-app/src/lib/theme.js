// Light / dark mode. Frontend only: the choice is saved in this browser (localStorage).
//   "light"  always light
//   "dark"   always dark
//   "system" follow the device setting (default)
// The colors themselves live in index.css; this file only sets data-theme on <html>.
import { useEffect, useState } from "react";

const KEY = "teamhub-theme";
export const THEMES = ["light", "dark", "system"];

export function getSavedTheme() {
  try {
    const t = localStorage.getItem(KEY);
    return THEMES.includes(t) ? t : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === "light" || theme === "dark") root.setAttribute("data-theme", theme);
  else root.removeAttribute("data-theme");
}

/** React hook: [theme, setTheme]. Changing it applies and saves the choice. */
export function useTheme() {
  const [theme, setThemeState] = useState(getSavedTheme);

  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* private browsing: the choice just won't be remembered */
    }
  }, [theme]);

  return [theme, setThemeState];
}
