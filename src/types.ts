export type Status = "todo" | "doing" | "review" | "done";
export type Priority = "baja" | "media" | "alta";
export type Tag = "decision" | "blocker" | "next";

export type Project = { id: number; name: string; total: number; done: number };

export type Task = {
  id: number;
  project_id: number;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  assignee: string;
  created_at: string;
  activity: number; // entradas del hilo
  blockers: number; // bloqueos activos (no resueltos)
  decisions: number;
  deps: number[]; // ids de las que esta tarea depende
};

export type Entry = {
  id: number;
  task_id: number;
  kind: "note" | "change";
  tag: Tag | null;
  body: string;
  author: string;
  resolved: 0 | 1;
  created_at: string;
};

export const ME = "Tú";

export const STATUSES: { key: Status; label: string }[] = [
  { key: "todo", label: "Por hacer" },
  { key: "doing", label: "En progreso" },
  { key: "review", label: "En revisión" },
  { key: "done", label: "Completado" },
];
export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.key, s.label])) as Record<Status, string>;

export const PRIORITIES: { key: Priority; label: string; rank: number }[] = [
  { key: "alta", label: "Alta", rank: 3 },
  { key: "media", label: "Media", rank: 2 },
  { key: "baja", label: "Baja", rank: 1 },
];
export const PRIORITY_LABEL = Object.fromEntries(PRIORITIES.map((p) => [p.key, p.label])) as Record<Priority, string>;

export const TAGS: { key: Tag; label: string; plural: string }[] = [
  { key: "decision", label: "Decisión", plural: "Decisiones" },
  { key: "blocker", label: "Bloqueo", plural: "Bloqueos" },
  { key: "next", label: "Siguiente paso", plural: "Siguientes pasos" },
];
