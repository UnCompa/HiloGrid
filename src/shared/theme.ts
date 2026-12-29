// Preferencia de tema. La resolución y el primer pintado viven en public/theme.js.
import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark" | "system";

declare global {
  interface Window {
    hgTheme: { pref: () => Theme; isDark: (value: Theme) => boolean; apply: () => void };
  }
}

const subscribe = (listener: () => void) => {
  window.addEventListener("hg:theme", listener);
  return () => window.removeEventListener("hg:theme", listener);
};

export const useTheme = () => useSyncExternalStore(subscribe, window.hgTheme.pref);

/** Cambia el tema revelándolo en círculo desde `origin`, si el navegador y el usuario lo permiten. */
export function setTheme(theme: Theme, origin: Element) {
  const root = document.documentElement;
  const apply = () => {
    localStorage.setItem("hg.theme", theme);
    window.hgTheme.apply();
  };
  const unchanged = window.hgTheme.isDark(theme) === root.classList.contains("dark");
  if (unchanged || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();

  const { x, y, width, height } = origin.getBoundingClientRect();
  const [cx, cy] = [x + width / 2, y + height / 2];
  root.style.setProperty("--reveal-x", `${cx}px`);
  root.style.setProperty("--reveal-y", `${cy}px`);
  // Hasta la esquina más lejana: un radio mayor acaba la revelación antes de que se vea.
  root.style.setProperty("--reveal-r", `${Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy))}px`);
  root.dataset.themeSwitch = "";
  document.startViewTransition(apply).finished.finally(() => delete root.dataset.themeSwitch);
}
