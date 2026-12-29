import { PRIORITIES, STATUSES, type Task } from "../../shared/types";

/** Relación de cada tarea con la tarea activa (hover/abierta/enfocada). */
export type Rel = "self" | "up" | "down" | "dim" | null;
export function relationMap(tasks: Task[], activeId: number | null): (id: number) => Rel {
  const self = tasks.find((t) => t.id === activeId);
  if (!self) return () => null;
  const up = new Set(self.deps);
  const down = new Set(tasks.filter((t) => t.deps.includes(self.id)).map((t) => t.id));
  if (!up.size && !down.size) return () => null; // sin vínculos: no atenúes nada
  return (id) => (id === self.id ? "self" : up.has(id) ? "up" : down.has(id) ? "down" : "dim");
}

export type Filters = { query: string; assignee: string; onlyBlocked: boolean };
export const NO_FILTERS: Filters = { query: "", assignee: "all", onlyBlocked: false };

/** Valor del responsable en filtros y selectores: por usuario, por texto heredado o "none". */
export const assigneeKey = (t: Pick<Task, "assignee" | "assignee_id">) => (t.assignee_id ? `u:${t.assignee_id}` : t.assignee ? `t:${t.assignee}` : "none");

export function filterTasks(tasks: Task[], { query, assignee, onlyBlocked }: Filters) {
  const needle = query.trim().toLowerCase();
  return tasks.filter((t) => {
    if (onlyBlocked && !t.blockers) return false;
    if (assignee !== "all" && assigneeKey(t) !== assignee) return false;
    return !needle || `${t.title} ${t.description} ${t.assignee}`.toLowerCase().includes(needle);
  });
}

export type SortKey = "title" | "status" | "priority" | "assignee" | "signals" | "deps" | "activity";
export type Sort = { key: SortKey; dir: "asc" | "desc" };

const sortValue: Record<SortKey, (t: Task) => string | number> = {
  title: (t) => t.title.toLowerCase(),
  status: (t) => STATUSES.findIndex((s) => s.key === t.status),
  priority: (t) => PRIORITIES.find((p) => p.key === t.priority)!.rank,
  assignee: (t) => t.assignee.toLowerCase() || "\uffff",
  signals: (t) => t.blockers * 100 + t.decisions,
  deps: (t) => t.deps.length,
  activity: (t) => t.activity,
};

export function sortTasks(tasks: Task[], { key, dir }: Sort) {
  const get = sortValue[key];
  const sign = dir === "asc" ? 1 : -1;
  return [...tasks].sort((a, b) => {
    const x = get(a), y = get(b);
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "es");
    return c * sign || a.id - b.id;
  });
}
