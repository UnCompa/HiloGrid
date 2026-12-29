// Avisos globales: cualquier módulo llama a notify() y <Toasts/> los muestra.
import { useRef, useSyncExternalStore } from "react";
import { t } from "./i18n";
import { animateList } from "./motion";

type Toast = { id: number; message: string };
let toasts: Toast[] = [];
let nextId = 0;
const listeners = new Set<() => void>();

function set(next: Toast[]) {
  toasts = next;
  for (const l of listeners) l();
}
const dismiss = (id: number) => set(toasts.filter((x) => x.id !== id));

export function notify(message: string) {
  if (toasts.some((x) => x.message === message)) return;
  const id = ++nextId;
  set([...toasts, { id, message }]);
  // Mientras se lee la pila (puntero o foco encima) nada caduca.
  const expire = () => (document.querySelector(".toasts:is(:hover, :focus-within)") ? setTimeout(expire, 1000) : dismiss(id));
  setTimeout(expire, 6000);
}

/** Ejecuta una acción de red; si falla avisa y devuelve false. */
export async function attempt(what: string, action: () => Promise<unknown>) {
  try {
    await action();
    return true;
  } catch (e) {
    // fetch lanza TypeError cuando no hay conexión; el resto trae el mensaje de la API.
    const reason = e instanceof TypeError ? t.common.noConnection : (e as Error).message;
    notify(`${what}: ${reason}`);
    return false;
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function Toasts() {
  const list = useSyncExternalStore(subscribe, () => toasts);
  // En táctil, el primer toque despliega la pila; el siguiente cierra.
  const expandOnly = useRef(false);
  return (
    <div className="toasts" role="alert" ref={animateList}>
      {list.map((x) => (
        <button type="button" key={x.id} className="toast" onPointerDown={(e) => {
            expandOnly.current = e.pointerType === "touch" && list.length > 1 && !e.currentTarget.parentElement!.matches(":focus-within");
          }}
          onClick={(e) => {
            if (!expandOnly.current) return dismiss(x.id);
            expandOnly.current = false;
            e.currentTarget.focus();
          }}
          title={t.common.closeToast}>
          {x.message}
        </button>
      ))}
    </div>
  );
}
