import type { Db } from "./db";
import { seed } from "./seed";

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";

const TASKS_SQL = `CREATE TABLE IF NOT EXISTS tasks (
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
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");

  db.exec(`CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${NOW})
  )`);

  // Migración: la primera versión solo tenía 3 estados y no tenía prioridad/responsable.
  const old = db.get<{ sql: string }>("SELECT sql FROM sqlite_master WHERE type='table' AND name='tasks'");
  if (old && !old.sql.includes("'review'")) {
    db.exec("PRAGMA foreign_keys = OFF");
    db.transaction(() => {
      db.exec("ALTER TABLE tasks RENAME TO tasks_old");
      db.exec(TASKS_SQL);
      db.exec(
        "INSERT INTO tasks (id, project_id, title, description, status, created_at) SELECT id, project_id, title, description, status, created_at FROM tasks_old",
      );
      db.exec("DROP TABLE tasks_old");
    });
    db.exec("PRAGMA foreign_keys = ON");
  }
  db.exec(TASKS_SQL);

  db.exec(`CREATE TABLE IF NOT EXISTS task_deps (
    task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    depends_on_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    PRIMARY KEY (task_id, depends_on_id),
    CHECK (task_id <> depends_on_id)
  )`);
  db.exec(`CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('note','change')),
    tag TEXT CHECK (tag IN ('decision','blocker','next')),
    body TEXT NOT NULL,
    author TEXT NOT NULL,
    resolved INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (${NOW})
  )`);
  db.exec("CREATE INDEX IF NOT EXISTS idx_entries_task ON entries(task_id)");

  // Datos de ejemplo solo la primera vez
  if (db.get<{ user_version: number }>("PRAGMA user_version")!.user_version === 0) {
    if (db.get<{ n: number }>("SELECT COUNT(*) AS n FROM projects")!.n === 0) seed(db);
    db.exec("PRAGMA user_version = 1");
  }
}
