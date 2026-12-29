import autoAnimate from "@formkit/auto-animate";

/**
 * ref para listas: sus hijos se animan al entrar, salir o reordenarse.
 * Es una función estable, así que se conecta una vez por elemento; respeta prefers-reduced-motion.
 */
export const animateList = (element: HTMLElement | null) => {
  if (element) autoAnimate(element, { duration: 180 });
};

/**
 * Animación de salida: marca el elemento con data-closing (ver motion.css) y avisa al terminar.
 * Sin animación (prefers-reduced-motion) avisa enseguida. Quitar el atributo antes cancela el cierre.
 */
export function leave(element: HTMLElement | null, then: () => void) {
  if (!element) return then();
  if ("closing" in element.dataset) return;
  element.dataset.closing = "";
  Promise.allSettled(element.getAnimations().map((a) => a.finished)).then(() => "closing" in element.dataset && then());
}
