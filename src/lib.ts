import { PRIORITIES, STATUSES, type Task } from "./types";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

/** SQLite antiguo guardaba "YYYY-MM-DD HH:MM:SS" (UTC); el nuevo, ISO. */
export const parseDate = (s: string) => new Date(s.includes("T") ? s : s.replace(" ", "T") + "Z");

const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
export function timeAgo(s: string) {
  const sec = (parseDate(s).getTime() - Date.now()) / 1000;
  const abs = Math.abs(sec);
  if (abs < 60) return "ahora";
  if (abs < 3600) return rtf.format(Math.round(sec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(sec / 3600), "hour");
  if (abs < 7 * 86400) return rtf.format(Math.round(sec / 86400), "day");
  return parseDate(s).toLocaleDateString("es", { day: "numeric", month: "short" });
}

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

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

export function filterTasks(tasks: Task[], q: string, assignee: string, onlyBlocked: boolean) {
  const needle = q.trim().toLowerCase();
  return tasks.filter((t) => {
    if (onlyBlocked && !t.blockers) return false;
    if (assignee === "none" ? t.assignee !== "" : assignee !== "all" && t.assignee !== assignee) return false;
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
