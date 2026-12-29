// Recorrido de bienvenida. Se puede omitir en cualquier paso y repetir desde el menú de usuario.
import type { DriveStep } from "driver.js";

const STEPS: { target: string; title: string; description: string }[] = [
  { target: "projects", title: "Tus proyectos", description: "Cada uno muestra su progreso. Solo ves aquellos de los que eres miembro." },
  { target: "board", title: "El tablero", description: "Cada tarjeta es una tarea y cada columna, un estado." },
  { target: "card", title: "El hilo", description: "Abre una tarea para ver sus decisiones, bloqueos y siguientes pasos." },
  { target: "filters", title: "Encontrar cosas", description: "Busca, filtra por responsable o muestra solo lo bloqueado." },
  { target: "view", title: "Grid o tabla", description: "La tabla permite ordenar por cualquier columna." },
  { target: "new", title: "Nueva tarea", description: "También con la tecla n. Con j y k te mueves, Enter abre y Esc cierra." },
  { target: "user", title: "Tu menú", description: "Tu cuenta, los tokens para conectar agentes y este recorrido." },
];

const seenKey = (userId: number) => `hg.tour.${userId}`;
export const tourSeen = (userId: number) => localStorage.getItem(seenKey(userId)) !== null;

export async function startTour(userId: number) {
  // Se descarga solo cuando hace falta: casi nadie lo ve más de una vez.
  const [{ driver }] = await Promise.all([import("driver.js"), import("driver.js/dist/driver.css")]);
  // Solo los elementos visibles: según el ancho y los permisos, algunos no están.
  const steps: DriveStep[] = STEPS.flatMap(({ target, title, description }) => {
    const element = [...document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`)].find((el) => el.getClientRects().length);
    return element ? [{ element, popover: { title, description } }] : [];
  });
  if (!steps.length) return;

  const tour = driver({
    steps,
    showProgress: true,
    progressText: "{{current}} de {{total}}",
    nextBtnText: "Siguiente",
    prevBtnText: "Atrás",
    doneBtnText: "Entendido",
    popoverClass: "tour",
    overlayColor: "black",
    overlayOpacity: Number(getComputedStyle(document.documentElement).getPropertyValue("--tour-overlay")),
    animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    onPopoverRender: (popover) => {
      const skip = document.createElement("button");
      skip.type = "button";
      skip.className = "tour-skip";
      skip.textContent = "Omitir";
      skip.addEventListener("click", () => tour.destroy());
      popover.footer.prepend(skip);
    },
    onDestroyed: () => localStorage.setItem(seenKey(userId), "1"),
  });
  tour.drive();
}
