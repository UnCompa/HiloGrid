// Tipos y constantes que comparten la API y la interfaz.
export const STATUSES = [
  { key: "todo", label: "Por hacer" },
  { key: "doing", label: "En progreso" },
  { key: "review", label: "En revisión" },
  { key: "done", label: "Completado" },
] as const;
export const PRIORITIES = [
  { key: "alta", label: "Alta", rank: 3 },
  { key: "media", label: "Media", rank: 2 },
  { key: "baja", label: "Baja", rank: 1 },
] as const;
export const TAGS = [
  { key: "decision", label: "Decisión", plural: "Decisiones" },
  { key: "blocker", label: "Bloqueo", plural: "Bloqueos" },
  { key: "next", label: "Siguiente paso", plural: "Siguientes pasos" },
] as const;

/** Roles por proyecto, de menos a más permisos. */
export const ROLES = [
  { key: "viewer", label: "Lector" },
  { key: "editor", label: "Editor" },
  { key: "owner", label: "Propietario" },
] as const;

export type Role = (typeof ROLES)[number]["key"];
export const ROLE_KEYS = ROLES.map((r) => r.key) as [Role, ...Role[]];
export const can = (role: Role, needed: Role) => ROLE_KEYS.indexOf(role) >= ROLE_KEYS.indexOf(needed);

export type User = { id: number; username: string; name: string; is_admin: boolean };
export type Member = { user_id: number; username: string; name: string; role: Role };
export type ApiToken = { id: number; name: string; created_at: string; expires_at: string };
/** Duraciones que se pueden elegir al crear un token. */
export const TOKEN_DAYS = [30, 90, 365] as const;
export const DEFAULT_TOKEN_DAYS = 90;

export type Status = (typeof STATUSES)[number]["key"];
export type Priority = (typeof PRIORITIES)[number]["key"];
export type Tag = (typeof TAGS)[number]["key"];

export const STATUS_KEYS = STATUSES.map((s) => s.key) as [Status, ...Status[]];
export const PRIORITY_KEYS = PRIORITIES.map((p) => p.key) as [Priority, ...Priority[]];
export const TAG_KEYS = TAGS.map((t) => t.key) as [Tag, ...Tag[]];
export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.key, s.label])) as Record<Status, string>;
export const PRIORITY_LABEL = Object.fromEntries(PRIORITIES.map((p) => [p.key, p.label])) as Record<Priority, string>;

/** Longitudes máximas: la API las valida y los campos las aplican. */
export const LIMITS = { name: 200, title: 200, person: 100, description: 10_000, body: 10_000, username: 40, password: 200, passwordMin: 8 } as const;

export type Project = { id: number; name: string; total: number; done: number; role: Role };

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

/** Lo que el usuario puede restaurar o eliminar para siempre. */
export type Trash = {
  projects: { id: number; name: string; deleted_at: string }[];
  tasks: { id: number; title: string; project_name: string; deleted_at: string }[];
};

export type TaskPatch = Partial<Pick<Task, "title" | "description" | "status" | "priority" | "assignee" | "deps">>;
