// Preferencia de tema. La resolución y el primer pintado viven en public/theme.js.
import { useSyncExternalStore } from "react";
import { reducedMotion } from "./motion";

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

/** Cambia el tema con un barrido, si el navegador y el usuario lo permiten. */
export function setTheme(theme: Theme) {
  const root = document.documentElement;
  const apply = () => {
    localStorage.setItem("hg.theme", theme);
    window.hgTheme.apply();
  };
  const unchanged = window.hgTheme.isDark(theme) === root.classList.contains("dark");
  if (unchanged || !document.startViewTransition || reducedMotion()) return apply();
  root.dataset.themeSwitch = "";
  document.startViewTransition(apply).finished.finally(() => delete root.dataset.themeSwitch);
}
