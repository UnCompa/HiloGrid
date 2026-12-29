// Avisos globales: cualquier módulo llama a notify() y <Toasts/> los muestra.
import { useSyncExternalStore } from "react";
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
  setTimeout(dismiss, 6000, id);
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
  return (
    <div className="toasts" role="alert" ref={animateList}>
      {list.map((x) => (
        <button type="button" key={x.id} className="toast" onClick={() => dismiss(x.id)} title={t.common.closeToast}>
          {x.message}
        </button>
      ))}
    </div>
  );
}
