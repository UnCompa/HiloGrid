// Arrastre y deslizamiento de tarjetas con Pointer Events. Mientras dura el gesto se toca
// el DOM directamente (data-* y style): React no los pisa al volver a pintar.
import { reducedMotion } from "../../shared/motion";
import type { Status, Task } from "../../shared/types";

/** Margen en px antes de considerar que el puntero se ha movido. */
export const SLOP = 8;
/** Pulsación quieta que, en táctil, levanta la tarjeta. */
const LONG_PRESS_MS = 350;

/** Qué quiere hacer quien mueve el puntero. En táctil, moverse sin haber esperado nunca arrastra. */
export function intent(dx: number, dy: number, touch: boolean): "wait" | "drag" | "swipe" | "scroll" {
  if (Math.hypot(dx, dy) <= SLOP) return "wait";
  if (!touch) return "drag";
  return Math.abs(dx) > Math.abs(dy) * 1.5 ? "swipe" : "scroll";
}

/** Acción de un deslizamiento al soltar: 35 % de la tarjeta, con tope de 120 px. */
export function swipeAction(dx: number, width: number): "done" | "trash" | null {
  if (Math.abs(dx) < Math.min(120, width * 0.35)) return null;
  return dx > 0 ? "done" : "trash";
}

export type GestureHandlers = { onMove: (id: number, status: Status) => void; onTrash: (task: Task) => void };

type Down = { pointerId: number; pointerType: string; button: number; clientX: number; clientY: number; currentTarget: HTMLElement };

let active = false;
let lifted = false;
export const gestureActive = () => active;

/** ref del tablero: con una tarjeta levantada, el dedo arrastra en vez de desplazar. */
export const blockScroll = (board: HTMLElement | null) => board?.addEventListener("touchmove", preventWhileLifted, { passive: false });
const preventWhileLifted = (e: Event) => lifted && e.preventDefault();

export function startGesture(down: Down, task: Task, { onMove, onTrash }: GestureHandlers) {
  if (active || down.button !== 0) return;
  active = true;
  const card = down.currentTarget;
  const board = card.closest<HTMLElement>(".board");
  const touch = down.pointerType !== "mouse";
  const controller = new AbortController();
  let mode: ReturnType<typeof intent> = "wait";
  let ghost: HTMLElement | null = null;
  let over: HTMLElement | null = null;
  let x = down.clientX;
  let y = down.clientY;
  let frame = 0;

  const hover = (next: HTMLElement | null) => {
    if (next === over) return;
    delete over?.dataset.over;
    over = next;
    if (over) over.dataset.over = "";
  };
  const track = () => {
    ghost!.style.translate = `${x - down.clientX}px ${y - down.clientY}px`;
    hover(document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-status]") ?? null);
  };
  // Cerca de un borde, la página (o el tablero, a lo ancho) se desplaza sola.
  const autoScroll = () => {
    const step = (at: number, from: number, to: number) => (at < from + 48 ? -10 : at > to - 48 ? 10 : 0);
    const top = step(y, 0, innerHeight);
    const box = board?.getBoundingClientRect();
    const left = box ? step(x, box.left, box.right) : 0;
    if (top) window.scrollBy(0, top);
    if (left) board!.scrollBy(left, 0);
    if (top || left) track();
    frame = requestAnimationFrame(autoScroll);
  };

  const lift = () => {
    mode = "drag";
    lifted = true;
    const box = card.getBoundingClientRect();
    ghost = card.cloneNode(true) as HTMLElement;
    ghost.removeAttribute("data-task-id");
    ghost.removeAttribute("data-tour");
    ghost.inert = true;
    ghost.classList.add("card-ghost");
    Object.assign(ghost.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    document.body.append(ghost);
    card.dataset.lifted = "";
    track();
    frame = requestAnimationFrame(autoScroll);
  };
  const timer = touch ? setTimeout(lift, LONG_PRESS_MS) : undefined;

  const swiped = () => {
    const action = swipeAction(x - down.clientX, card.offsetWidth);
    return action === "done" && task.status === "done" ? null : action;
  };

  const end = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    controller.abort();
    ghost?.remove();
    hover(null);
    delete card.dataset.lifted;
    delete card.dataset.swipe;
    delete card.dataset.armed;
    card.style.translate = "";
    active = false;
    lifted = false;
  };
  /** Tras un gesto, soltar no debe abrir la tarea. */
  const swallowClick = () => {
    const stop = (e: Event) => e.stopPropagation();
    window.addEventListener("click", stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 50);
  };

  const listen = <K extends "pointermove" | "pointerup" | "pointercancel">(type: K, fn: (e: PointerEvent) => void) =>
    window.addEventListener(type, (e) => e.pointerId === down.pointerId && fn(e), { signal: controller.signal });

  listen("pointermove", (e) => {
    x = e.clientX;
    y = e.clientY;
    const dx = x - down.clientX;
    if (mode === "wait") {
      const next = intent(dx, y - down.clientY, touch);
      if (next === "wait") return;
      clearTimeout(timer);
      if (next === "scroll") return end();
      if (next === "drag") return lift();
      mode = next;
    }
    if (mode === "drag") return track();
    if (!reducedMotion()) card.style.translate = `${dx}px 0`;
    card.dataset.swipe = dx > 0 ? "done" : "trash";
    if (swiped()) card.dataset.armed = "";
    else delete card.dataset.armed;
  });
  listen("pointerup", () => {
    const status = over?.dataset.status as Status | undefined;
    const action = mode === "swipe" ? swiped() : null;
    if (mode !== "wait") swallowClick();
    end();
    if (status && status !== task.status) onMove(task.id, status);
    if (action === "done") onMove(task.id, "done");
    if (action === "trash") onTrash(task);
  });
  listen("pointercancel", end);
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Escape") return;
      e.stopPropagation(); // Esc cancela el arrastre, no cierra el panel
      if (mode !== "wait") swallowClick();
      end();
    },
    { capture: true, signal: controller.signal },
  );
}
