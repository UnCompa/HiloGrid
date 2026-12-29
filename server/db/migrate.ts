import { sql } from "drizzle-orm";
import type { Db } from "./index";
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
export function initSchema(db: Db) {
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
  exec(`CREATE TABLE IF NOT EXISTS project_members (
    project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('viewer','editor','owner')),
    PRIMARY KEY (project_id, user_id)
  )`);

  // Datos de ejemplo solo la primera vez
  const version = db.get<{ user_version: number }>(sql.raw("PRAGMA user_version"))!.user_version;
  if (version === 0) {
    if (db.get<{ n: number }>(sql.raw("SELECT COUNT(*) AS n FROM projects"))!.n === 0) seed(db);
    exec("PRAGMA user_version = 1");
  }
}
