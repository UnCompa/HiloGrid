import { sql } from "drizzle-orm";
import type { Db, Store } from "./index";
import { PG_SCHEMA } from "./migrate.pg";
import { linkAssignees } from "./migrate.assignee";
import { projects } from "./schema";
import { seed } from "./seed";

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";

const tasksSql = (table: string) => `CREATE TABLE IF NOT EXISTS ${table} (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo','doing','review','done')),
  priority TEXT NOT NULL DEFAULT 'media' CHECK (priority IN ('baja','media','alta')),
  assignee TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (${NOW})
)`;

/** Crea las tablas, migra bases antiguas y carga datos de ejemplo la primera vez. */
export async function initSchema(store: Store) {
  if (store.sqlite) initSqlite(store.sqlite);
  // En una sola transacción: un arranque a medias no deja ejemplos a medias ni los carga dos veces.
  await store.tx(async (db) => {
    const first = await firstRun(db, !!store.sqlite);
    await linkAssignees(db, !!store.sqlite);
    if (!first) return;
    if ((await db.select({ id: projects.id }).from(projects).limit(1)).length === 0) await seed(db);
  });
}

async function firstRun(db: Db, isSqlite: boolean) {
  if (isSqlite) {
    if (db.get<{ user_version: number }>(sql.raw("PRAGMA user_version"))!.user_version !== 0) return false;
    db.run(sql.raw("PRAGMA user_version = 1"));
    return true;
  }
  const pg = db as unknown as { execute(query: unknown): Promise<unknown[]> };
  for (const statement of PG_SCHEMA) await pg.execute(sql.raw(statement));
  return (await pg.execute(sql.raw("INSERT INTO meta VALUES ('seeded') ON CONFLICT DO NOTHING RETURNING key"))).length > 0;
}

function initSqlite(db: Db) {
  const exec = (statement: string) => void db.run(sql.raw(statement));
  exec("PRAGMA journal_mode = WAL");
  exec("PRAGMA foreign_keys = ON");

  exec(`CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${NOW})
  )`);

  // Migración: la primera versión solo tenía 3 estados y no tenía prioridad/responsable.
  const old = db.get<{ sql: string }>(sql.raw("SELECT sql FROM sqlite_master WHERE type='table' AND name='tasks'"));
  if (old?.sql && !old.sql.includes("'review'")) {
    // Se crea la tabla nueva y se renombra al final: renombrar la antigua arrastraría las claves foráneas de sus hijas.
    exec("PRAGMA foreign_keys = OFF");
    db.transaction((tx) => {
      tx.run(sql.raw(tasksSql("tasks_new")));
      tx.run(sql.raw(
        "INSERT INTO tasks_new (id, project_id, title, description, status, created_at) SELECT id, project_id, title, description, status, created_at FROM tasks",
      ));
      tx.run(sql.raw("DROP TABLE tasks"));
      tx.run(sql.raw("ALTER TABLE tasks_new RENAME TO tasks"));
    });
    exec("PRAGMA foreign_keys = ON");
  }
  exec(tasksSql("tasks"));

  // ---------- Papelera ----------
  for (const table of ["projects", "tasks"])
    if (!db.get(sql.raw(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = 'deleted_at'`))) exec(`ALTER TABLE ${table} ADD COLUMN deleted_at TEXT`);

  exec(`CREATE TABLE IF NOT EXISTS task_deps (
    task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    depends_on_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    PRIMARY KEY (task_id, depends_on_id),
    CHECK (task_id <> depends_on_id)
  )`);
  exec(`CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('note','change')),
    tag TEXT CHECK (tag IN ('decision','blocker','next')),
    body TEXT NOT NULL,
    author TEXT NOT NULL,
    resolved INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (${NOW})
  )`);
  exec("CREATE INDEX IF NOT EXISTS idx_entries_task ON entries(task_id)");

  // ---------- Usuarios y permisos ----------
  exec(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    is_admin INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (${NOW})
  )`);
  exec(`CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  )`);
  exec(`CREATE TABLE IF NOT EXISTS api_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (${NOW})
  )`);

  // Migración: los tokens no caducaban. Los existentes reciben 90 días desde ahora.
  if (!db.get(sql.raw("SELECT 1 AS x FROM pragma_table_info('api_tokens') WHERE name = 'expires_at'"))) {
    db.transaction((tx) => {
      // '' = caducado: un alta sin fecha (versión anterior de la app) no queda eterna.
      tx.run(sql.raw("ALTER TABLE api_tokens ADD COLUMN expires_at TEXT NOT NULL DEFAULT ''"));
      tx.run(sql.raw("UPDATE api_tokens SET expires_at = strftime('%Y-%m-%dT%H:%M:%fZ','now','+90 days')"));
    });
  }

  exec(`CREATE TABLE IF NOT EXISTS project_members (
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('viewer','editor','owner')),
    PRIMARY KEY (project_id, user_id)
  )`);

  // ---------- Notificaciones ----------
  exec(`CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    entry_id INTEGER REFERENCES entries(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('mention','assigned')),
    actor TEXT NOT NULL,
    read_at TEXT,
    created_at TEXT NOT NULL DEFAULT (${NOW})
  )`);
  exec("CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, id)");

  // ---------- Webhook de GitHub ----------
  exec(`CREATE TABLE IF NOT EXISTS webhooks (
    project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
    secret TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${NOW})
  )`);
  exec(`CREATE TABLE IF NOT EXISTS webhook_refs (
    task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    ref TEXT NOT NULL,
    PRIMARY KEY (task_id, ref)
  )`);
}
