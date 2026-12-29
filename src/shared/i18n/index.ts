// Idioma de la interfaz. `t` es el diccionario activo: se lee al pintar, nunca en constantes de módulo.
// Root se suscribe con useLang(), así que al cambiar de idioma se repinta todo sin recargar.
import { useSyncExternalStore } from "react";
import { AGENT_SUFFIX } from "../../../shared/history";
import { en } from "./en";
import { type Dict, es } from "./es";

const DICTS = { es, en } satisfies Record<string, Dict>;
export type Lang = keyof typeof DICTS;
export const LANGUAGES: readonly { value: Lang; label: string }[] = [
  { value: "es", label: "Español" },
  { value: "en", label: "English" },
];

/** La elección guardada manda; si no, español para quien lo prefiere e inglés para el resto. */
export const detectLang = (saved: string | null, preferred: readonly string[]): Lang =>
  saved && Object.hasOwn(DICTS, saved) ? (saved as Lang) : preferred[0]?.toLowerCase().startsWith("es") ? "es" : "en";

export let lang: Lang = "es";
export let t: Dict = es;

const listeners = new Set<() => void>();
function activate(next: Lang) {
  lang = next;
  t = DICTS[next];
  document.documentElement.lang = next;
  for (const listener of listeners) listener();
}
// Sin window (pruebas) se queda en español.
if (typeof window !== "undefined") activate(detectLang(localStorage.getItem("hg.lang"), navigator.languages));

export function setLang(next: Lang) {
  localStorage.setItem("hg.lang", next);
  activate(next);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useLang = () => useSyncExternalStore(subscribe, () => lang);

/** Props del selector de idioma, para <Picker> o una sección de <Menu>. */
export const useLangChoice = () => ({ label: t.language, value: useLang(), options: LANGUAGES, onChange: setLang });

/** Autor guardado en el hilo, con la marca de agente en el idioma activo. */
export const authorName = (author: string) => (author.endsWith(AGENT_SUFFIX) ? author.slice(0, -AGENT_SUFFIX.length) + t.agentSuffix : author);
