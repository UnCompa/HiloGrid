import autoAnimate, { type AnimationController } from "@formkit/auto-animate";

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const lists = new WeakMap<Element, AnimationController>();

/**
 * ref para listas: sus hijos se animan al entrar, salir o reordenarse.
 * Es una función estable, así que se conecta una vez por elemento; respeta prefers-reduced-motion.
 */
export const animateList = (element: HTMLElement | null) => {
  if (element) lists.set(element, autoAnimate(element, { duration: 180 }));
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

function folded(el: HTMLElement): Keyframe[] {
  // Una fila de tabla no admite altura 0: se desvanece.
  if (el.tagName === "TR") return [{ opacity: 1 }, { opacity: 0, transform: "translateX(-12px)" }];
  const gap = Number.parseFloat(getComputedStyle(el.parentElement!).rowGap) || 0;
  return [
    { height: `${el.offsetHeight}px`, minHeight: 0, overflow: "hidden", opacity: 1 },
    { height: 0, minHeight: 0, overflow: "hidden", opacity: 0, paddingBlock: 0, borderBlockWidth: 0, marginBlockEnd: `-${gap}px` },
  ];
}

/**
 * Pliega los elementos mientras `action` los borra. Si devuelve false, vuelven.
 * `action` debe terminar con la lista ya recargada.
 */
export async function collapse(selector: string, action: () => Promise<boolean>) {
  const items = [...document.querySelectorAll<HTMLElement>(selector)];
  // auto-animate animaría por segunda vez la salida.
  const controllers = items.map((el) => lists.get(el.parentElement!));
  for (const c of controllers) c?.disable();
  const animations = reducedMotion() ? [] : items.map((el) => el.animate(folded(el), { duration: 200, easing: "ease-in", fill: "forwards" }));
  await Promise.allSettled(animations.map((a) => a.finished));
  const ok = await action();
  if (!ok) {
    for (const a of animations) a.reverse();
    await Promise.allSettled(animations.map((a) => a.finished));
  }
  // Margen para que React confirme el borrado antes de soltar el estado plegado.
  setTimeout(() => {
    for (const a of animations) a.cancel();
    for (const c of controllers) c?.enable();
  }, 100);
}
