import autoAnimate from "@formkit/auto-animate";

/**
 * ref para listas: sus hijos se animan al entrar, salir o reordenarse.
 * Es una función estable, así que se conecta una vez por elemento; respeta prefers-reduced-motion.
 */
export const animateList = (element: HTMLElement | null) => {
  if (element) autoAnimate(element, { duration: 180 });
};
