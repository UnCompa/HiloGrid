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
export const TAG_KEYS = ["decision", "blocker", "next"] as const;

/** Roles por proyecto, de menos a más permisos. Sus nombres visibles están en src/shared/i18n. */
export const ROLE_KEYS = ["viewer", "editor", "owner"] as const;

export type Role = (typeof ROLE_KEYS)[number];
export const can = (role: Role, needed: Role) => ROLE_KEYS.indexOf(role) >= ROLE_KEYS.indexOf(needed);

export type User = { id: number; username: string; name: string; is_admin: boolean };
export type Member = { user_id: number; username: string; name: string; role: Role };
export type ApiToken = { id: number; name: string; created_at: string; expires_at: string };
/** Duraciones que se pueden elegir al crear un token. */
export const TOKEN_DAYS = [30, 90, 365] as const;
export const DEFAULT_TOKEN_DAYS = 90;

export type Status = (typeof STATUSES)[number]["key"];
export type Priority = (typeof PRIORITIES)[number]["key"];
export type Tag = (typeof TAG_KEYS)[number];

export const STATUS_KEYS = STATUSES.map((s) => s.key) as [Status, ...Status[]];
export const PRIORITY_KEYS = PRIORITIES.map((p) => p.key) as [Priority, ...Priority[]];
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
  /** Id de usuario del responsable. null: sin asignar, o `assignee` es texto heredado sin cuenta. */
  assignee_id: number | null;
  /** Nombre visible del responsable ("" = sin asignar). Solo lectura: se asigna con `assignee_id`. */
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

export const NOTIFICATION_KINDS = ["mention", "assigned"] as const;
/** Avisos que se guardan por usuario; los más antiguos se borran. */
export const MAX_NOTIFICATIONS = 100;
export type Notification = {
  id: number;
  kind: (typeof NOTIFICATION_KINDS)[number];
  actor: string;
  task_id: number;
  task_title: string;
  project_id: number;
  project_name: string;
  /** Comienzo de la nota; null en las asignaciones. */
  excerpt: string | null;
  read_at: string | null;
  created_at: string;
};

/** Lo que el usuario puede restaurar o eliminar para siempre. */
export type Trash = {
  projects: { id: number; name: string; deleted_at: string }[];
  tasks: { id: number; title: string; project_name: string; deleted_at: string }[];
};

export type TaskPatch = Partial<Pick<Task, "title" | "description" | "status" | "priority" | "assignee_id" | "deps">>;
/** Alguien a quien se le puede asignar una tarea. */
export type Assignable = Pick<Member, "user_id" | "username" | "name">;
export type MyTask = Task & { project_name: string };

/** Entrada de un hilo vista desde el resumen: con su tarea y su proyecto. */
export type OverviewItem = Pick<Entry, "id" | "task_id" | "kind" | "tag" | "body" | "author" | "created_at"> & { project_id: number; task_title: string };
export type OverviewProject = Pick<Project, "id" | "name" | "role"> & {
  status: Record<Status, number>;
  members: Pick<Member, "user_id" | "name">[];
};
/** Resumen de todo lo que el usuario puede ver. `blockers` y `next` van recortados; `*Total` cuenta todos. */
export type Overview = {
  projects: OverviewProject[];
  blockers: OverviewItem[];
  blockersTotal: number;
  next: OverviewItem[];
  nextTotal: number;
  activity: OverviewItem[];
};
