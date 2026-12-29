// Textos que el servidor escribe en los hilos. Se guardan en español; la interfaz los reconoce y los traduce al mostrarlos,
// así las entradas antiguas también se ven en el idioma elegido. Generarlos y reconocerlos vive junto para que no se desajusten.
import { PRIORITIES, PRIORITY_LABEL, type Priority, STATUS_LABEL, STATUSES, type Status } from "./domain";

/** Sufijo del autor cuando quien escribe es un agente por MCP. */
export const AGENT_SUFFIX = " (agente)";

export type ChangeText = {
  created: string;
  title: (from: string, to: string) => string;
  status: (from: Status, to: Status) => string;
  priority: (from: Priority, to: Priority) => string;
  /** Cadena vacía = sin asignar. */
  assignee: (from: string, to: string) => string;
  depends: (title: string) => string;
  undepends: (title: string) => string;
  commit: (sha: string, repo: string, title: string) => string;
  pr: (state: PrState, number: number | string, repo: string, title: string) => string;
};

export type PrState = "open" | "merged" | "closed";
const PR_ES: Record<PrState, string> = { open: "abierto", merged: "fusionado", closed: "cerrado" };

const UNASSIGNED = "Sin asignar";

export const CHANGE_ES: ChangeText = {
  created: "Tarea creada",
  title: (from, to) => `Título: «${from}» → «${to}»`,
  status: (from, to) => `Estado: ${STATUS_LABEL[from]} → ${STATUS_LABEL[to]}`,
  priority: (from, to) => `Prioridad: ${PRIORITY_LABEL[from]} → ${PRIORITY_LABEL[to]}`,
  assignee: (from, to) => `Responsable: ${from || UNASSIGNED} → ${to || UNASSIGNED}`,
  depends: (title) => `Ahora depende de «${title}»`,
  undepends: (title) => `Ya no depende de «${title}»`,
  commit: (sha, repo, title) => `Commit ${sha} en ${repo}: «${title}»`,
  pr: (state, number, repo, title) => `PR #${number} ${PR_ES[state]} en ${repo}: «${title}»`,
};

const statusKey = (label: string) => STATUSES.find((s) => s.label === label)?.key;
const priorityKey = (label: string) => PRIORITIES.find((p) => p.label === label)?.key;
const person = (name: string) => (name === UNASSIGNED ? "" : name);

const PATTERNS: [RegExp, (to: ChangeText, ...parts: string[]) => string | undefined][] = [
  [/^Tarea creada$/, (to) => to.created],
  [/^Título: «(.*)» → «(.*)»$/s, (to, a, b) => to.title(a, b)],
  [
    /^Estado: (.+) → (.+)$/,
    (to, a, b) => {
      const [x, y] = [statusKey(a), statusKey(b)];
      return x && y && to.status(x, y);
    },
  ],
  [
    /^Prioridad: (.+) → (.+)$/,
    (to, a, b) => {
      const [x, y] = [priorityKey(a), priorityKey(b)];
      return x && y && to.priority(x, y);
    },
  ],
  [/^Responsable: (.+) → (.+)$/s, (to, a, b) => to.assignee(person(a), person(b))],
  [/^Ahora depende de «(.*)»$/s, (to, a) => to.depends(a)],
  [/^Ya no depende de «(.*)»$/s, (to, a) => to.undepends(a)],
  [/^Commit (\S+) en (\S+): «(.*)»$/s, (to, a, b, c) => to.commit(a, b, c)],
  [
    /^PR #(\d+) (\S+) en (\S+): «(.*)»$/s,
    (to, a, b, c, d) => {
      const state = (Object.keys(PR_ES) as PrState[]).find((s) => PR_ES[s] === b);
      return state && to.pr(state, a, c, d);
    },
  ],
];

/** Traduce el texto de una entrada `change`. Lo que no reconoce se muestra tal cual. */
export function translateChange(body: string, to: ChangeText) {
  for (const [pattern, build] of PATTERNS) {
    const match = body.match(pattern);
    if (match) return build(to, ...match.slice(1)) ?? body;
  }
  return body;
}

/** Separa el enlace de las entradas del webhook. Ninguna otra empieza así, por lo que un título de tarea no puede colar un enlace. */
export function splitGithubUrl(body: string): [text: string, url?: string] {
  const match = body.match(/^((?:Commit|PR) .*) (https:\/\/github\.com\/\S*)$/s);
  return match ? [match[1], match[2]] : [body];
}
