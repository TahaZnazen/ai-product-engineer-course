"use client";
import { useSyncExternalStore } from "react";

/** Light or dark. Follows the device until you choose, then remembers your choice in this browser. */
export type Mode = "light" | "dark";
export const THEME_KEY = "course-theme";
/** Runs before the page is drawn, so the wrong colours never flash. */
export const firstPaint = `try{var m=localStorage.getItem("${THEME_KEY}");if(m==="light"||m==="dark")document.documentElement.dataset.mode=m}catch(e){}`;

const listeners = new Set<() => void>();
function listen(f: () => void) {
  const device = matchMedia("(prefers-color-scheme: dark)");
  listeners.add(f);
  device.addEventListener("change", f);
  return () => { listeners.delete(f); device.removeEventListener("change", f); };
}
function read(): Mode {
  const { mode, theme } = document.documentElement.dataset;
  const chosen = mode ?? theme;
  if (chosen === "light" || chosen === "dark") return chosen;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
export const useMode = () => useSyncExternalStore<Mode | undefined>(listen, read, () => undefined);

export function ThemeButton() {
  const mode = useMode();
  const other = mode === "dark" ? "light" : "dark";
  const change = () => {
    document.documentElement.dataset.mode = other;
    try { localStorage.setItem(THEME_KEY, other); } catch { /* private mode: the choice lasts until you close the tab */ }
    listeners.forEach((f) => f());
  };
  return <button type="button" className="theme" onClick={change} style={{ visibility: mode ? "visible" : "hidden" }}>{other === "dark" ? "Dark mode" : "Light mode"}</button>;
}
