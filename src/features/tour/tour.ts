// Recorrido de bienvenida. Se puede omitir en cualquier paso y repetir desde el menú de usuario.
import type { DriveStep } from "driver.js";
import { t } from "../../shared/i18n";

const TARGETS = ["projects", "board", "card", "filters", "view", "new", "user"] as const;

const seenKey = (userId: number) => `hg.tour.${userId}`;
export const tourSeen = (userId: number) => localStorage.getItem(seenKey(userId)) !== null;

export async function startTour(userId: number) {
  // Se descarga solo cuando hace falta: casi nadie lo ve más de una vez.
  const [{ driver }] = await Promise.all([import("driver.js"), import("driver.js/dist/driver.css")]);
  // Solo los elementos visibles: según el ancho y los permisos, algunos no están.
  const steps: DriveStep[] = TARGETS.flatMap((target) => {
    const element = [...document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`)].find((el) => el.getClientRects().length);
    return element ? [{ element, popover: { ...t.tour.steps[target] } }] : [];
  });
  if (!steps.length) return;

  const tour = driver({
    steps,
    showProgress: true,
    progressText: t.tour.progress,
    nextBtnText: t.tour.next,
    prevBtnText: t.tour.prev,
    doneBtnText: t.tour.done,
    popoverClass: "tour",
    overlayColor: "black",
    overlayOpacity: Number(getComputedStyle(document.documentElement).getPropertyValue("--tour-overlay")),
    animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    onPopoverRender: (popover) => {
      const skip = document.createElement("button");
      skip.type = "button";
      skip.className = "tour-skip";
      skip.textContent = t.tour.skip;
      skip.addEventListener("click", () => tour.destroy());
      popover.footer.prepend(skip);
    },
    onDestroyed: () => localStorage.setItem(seenKey(userId), "1"),
  });
  tour.drive();
}
