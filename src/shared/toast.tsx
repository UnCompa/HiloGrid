// Avisos globales: cualquier módulo llama a notify() y <Toasts/> los muestra.
import { useSyncExternalStore } from "react";
import { animateList } from "./motion";

type Toast = { id: number; message: string };
let toasts: Toast[] = [];
let nextId = 0;
const listeners = new Set<() => void>();

function set(next: Toast[]) {
  toasts = next;
  for (const l of listeners) l();
}
const dismiss = (id: number) => set(toasts.filter((t) => t.id !== id));

export function notify(message: string) {
  if (toasts.some((t) => t.message === message)) return;
  const id = ++nextId;
  set([...toasts, { id, message }]);
  setTimeout(dismiss, 6000, id);
}

/** Ejecuta una acción de red; si falla avisa y devuelve false. */
export async function attempt(what: string, action: () => Promise<unknown>) {
  try {
    await action();
    return true;
  } catch (e) {
    // fetch lanza TypeError cuando no hay conexión; el resto trae el mensaje de la API.
    const reason = e instanceof TypeError ? "no hay conexión con el servidor" : (e as Error).message;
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
  return (
    <div className="toasts" role="alert" ref={animateList}>
      {list.map((t) => (
        <button type="button" key={t.id} className="toast" onClick={() => dismiss(t.id)} title="Cerrar aviso">
          {t.message}
        </button>
      ))}
    </div>
  );
}
