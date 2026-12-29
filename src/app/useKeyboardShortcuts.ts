import { useEffect } from "react";

type Actions = {
  onEscape: () => void;
  onStep: (dir: 1 | -1) => void;
  /** Devuelve false si no hay nada que abrir. */
  onEnter: () => boolean;
  onNew: () => void;
};

/** Atajos globales. No actúan mientras se escribe ni con un diálogo abierto. */
export function useKeyboardShortcuts({ onEscape, onStep, onEnter, onNew }: Actions) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      // Diálogos, menús y el recorrido gestionan su propio teclado.
      if (el.closest?.("dialog, [role=menu]") || document.body.classList.contains("driver-active")) return;
      const typing = !!el.closest?.("input, textarea, select, [contenteditable='true']");

      if (e.key === "Escape") {
        if (typing) el.blur();
        onEscape();
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        onStep(1);
      } else if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        onStep(-1);
      } else if (e.key === "Enter") {
        if (!el.closest("button, a") && onEnter()) e.preventDefault(); // el botón enfocado actúa por sí mismo
      } else if (e.key === "n") {
        e.preventDefault();
        onNew();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}
