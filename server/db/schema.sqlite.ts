// Tablas de SQLite para Drizzle. Cambia a la vez schema.pg.ts y el DDL (migrate.ts y migrate.pg.ts).
import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { NOTIFICATION_KINDS, PRIORITY_KEYS, ROLE_KEYS, STATUS_KEYS, TAG_KEYS } from "../../shared/domain";

const createdAt = () => text("created_at").notNull().$defaultFn(() => new Date().toISOString());

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  created_at: createdAt(),
  deleted_at: text("deleted_at"), // en la papelera desde entonces
});

export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  project_id: integer("project_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  status: text("status", { enum: STATUS_KEYS }).notNull().default("todo"),
  priority: text("priority", { enum: PRIORITY_KEYS }).notNull().default("media"),
  assignee_id: integer("assignee_id"), // usuario responsable; null = nadie, o texto heredado en `assignee`
  // Nombre del responsable. Sobrevive al borrado del usuario. shortcut: si se pudiera renombrar usuarios, actualizarlo entonces.
  assignee: text("assignee").notNull().default(""),
  created_at: createdAt(),
  deleted_at: text("deleted_at"),
});

export const taskDeps = sqliteTable(
  "task_deps",
  { task_id: integer("task_id").notNull(), depends_on_id: integer("depends_on_id").notNull() },
  (t) => [primaryKey({ columns: [t.task_id, t.depends_on_id] })],
);

export const entries = sqliteTable("entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  task_id: integer("task_id").notNull(),
  kind: text("kind", { enum: ["note", "change"] }).notNull(),
  tag: text("tag", { enum: TAG_KEYS }),
  body: text("body").notNull(),
  author: text("author").notNull(),
  resolved: integer("resolved").$type<0 | 1>().notNull().default(0),
  created_at: createdAt(),
});

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull(),
  name: text("name").notNull(),
  password_hash: text("password_hash").notNull(),
  is_admin: integer("is_admin", { mode: "boolean" }).notNull().default(false),
  created_at: createdAt(),
});

export const sessions = sqliteTable("sessions", {
  token_hash: text("token_hash").primaryKey(),
  user_id: integer("user_id").notNull(),
  expires_at: text("expires_at").notNull(),
});

export const apiTokens = sqliteTable("api_tokens", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  user_id: integer("user_id").notNull(),
  name: text("name").notNull(),
  token_hash: text("token_hash").notNull(),
  created_at: createdAt(),
  expires_at: text("expires_at").notNull(),
});

export const projectMembers = sqliteTable(
  "project_members",
  { project_id: integer("project_id").notNull(), user_id: integer("user_id").notNull(), role: text("role", { enum: ROLE_KEYS }).notNull() },
  (t) => [primaryKey({ columns: [t.project_id, t.user_id] })],
);

export const notifications = sqliteTable("notifications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  user_id: integer("user_id").notNull(),
  task_id: integer("task_id").notNull(),
  entry_id: integer("entry_id"), // la nota que menciona; null en las asignaciones
  kind: text("kind", { enum: NOTIFICATION_KINDS }).notNull(),
  actor: text("actor").notNull(),
  read_at: text("read_at"),
  created_at: createdAt(),
});

// ---------- Webhook de GitHub ----------
// El secreto va en claro: hace falta tal cual para calcular el HMAC.
export const webhooks = sqliteTable("webhooks", {
  project_id: integer("project_id").primaryKey(),
  secret: text("secret").notNull(),
  created_at: createdAt(),
});

/** Commits y PR ya anotados en cada tarea: la reentrega no los repite. */
export const webhookRefs = sqliteTable(
  "webhook_refs",
  { task_id: integer("task_id").notNull(), ref: text("ref").notNull() },
  (t) => [primaryKey({ columns: [t.task_id, t.ref] })],
);
