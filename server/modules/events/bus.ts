// Aviso "algo cambió" entre quien escribe y las pestañas abiertas. No lleva datos.
const listeners = new Set<() => void>();

export function publish() {
  for (const listener of listeners) listener();
}
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
