import { Database } from "bun:sqlite";
import index from "./index.html";
import { seed } from "./seed";

const db = new Database("tablero.db", { create: true });
db.run("PRAGMA journal_mode = WAL");
db.run("PRAGMA foreign_keys = ON");

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";

db.run(`CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (${NOW})
)`);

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

// Migración: la versión anterior solo tenía 3 estados y no tenía prioridad/responsable.
const old = db.query("SELECT sql FROM sqlite_master WHERE type='table' AND name='tasks'").get() as { sql: string } | null;
if (old && !old.sql.includes("'review'")) {
  db.run("PRAGMA foreign_keys = OFF");
  db.transaction(() => {
    db.run("ALTER TABLE tasks RENAME TO tasks_old");
    db.run(TASKS_SQL);
    db.run(
      "INSERT INTO tasks (id, project_id, title, description, status, created_at) SELECT id, project_id, title, description, status, created_at FROM tasks_old",
    );
    db.run("DROP TABLE tasks_old");
  })();
  db.run("PRAGMA foreign_keys = ON");
}
db.run(TASKS_SQL);

db.run(`CREATE TABLE IF NOT EXISTS task_deps (
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  depends_on_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, depends_on_id),
  CHECK (task_id <> depends_on_id)
)`);
db.run(`CREATE TABLE IF NOT EXISTS entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('note','change')),
  tag TEXT CHECK (tag IN ('decision','blocker','next')),
  body TEXT NOT NULL,
  author TEXT NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (${NOW})
)`);
db.run("CREATE INDEX IF NOT EXISTS idx_entries_task ON entries(task_id)");

// Datos de ejemplo solo la primera vez
if ((db.query("PRAGMA user_version").get() as { user_version: number }).user_version === 0) {
  const n = (db.query("SELECT COUNT(*) AS n FROM projects").get() as { n: number }).n;
  if (n === 0) seed(db);
  db.run("PRAGMA user_version = 1");
}

// ---------- helpers ----------
type Row = Record<string, any>;
const json = (data: unknown, status = 200) => Response.json(data, { status });
const bad = (msg: string) => json({ error: msg }, 400);
const body = async (req: Request) => (await req.json().catch(() => ({}))) as Row;

const STATUS_LABEL: Record<string, string> = { todo: "Por hacer", doing: "En progreso", review: "En revisión", done: "Completado" };
const PRIORITY_LABEL: Record<string, string> = { baja: "Baja", media: "Media", alta: "Alta" };
const TAGS = ["decision", "blocker", "next"];

const TASK_SELECT = `SELECT t.id, t.project_id, t.title, t.description, t.status, t.priority, t.assignee, t.created_at,
  (SELECT COUNT(*) FROM entries e WHERE e.task_id = t.id) AS activity,
  (SELECT COUNT(*) FROM entries e WHERE e.task_id = t.id AND e.tag = 'blocker' AND e.resolved = 0) AS blockers,
  (SELECT COUNT(*) FROM entries e WHERE e.task_id = t.id AND e.tag = 'decision') AS decisions,
  (SELECT group_concat(depends_on_id) FROM task_deps d WHERE d.task_id = t.id) AS deps
  FROM tasks t`;
const shape = (r: Row) => ({ ...r, deps: r.deps ? String(r.deps).split(",").map(Number) : [] });
const getTask = (id: number | string) => {
  const r = db.query(`${TASK_SELECT} WHERE t.id = ?`).get(id) as Row | null;
  return r ? shape(r) : null;
};
const addEntry = (taskId: number, kind: "note" | "change", tag: string | null, text: string, author: string) =>
  db.query("INSERT INTO entries (task_id, kind, tag, body, author) VALUES (?,?,?,?,?) RETURNING *").get(taskId, kind, tag, text, author);

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  development: process.env.NODE_ENV !== "production",
  routes: {
    "/": index,

    "/api/projects": {
      GET: () =>
        json(
          db
            .query(
              `SELECT p.id, p.name, COUNT(t.id) AS total, COALESCE(SUM(t.status = 'done'), 0) AS done
               FROM projects p LEFT JOIN tasks t ON t.project_id = p.id GROUP BY p.id ORDER BY p.id`,
            )
            .all(),
        ),
      POST: async (req) => {
        const name = String((await body(req)).name ?? "").trim();
        if (!name) return bad("El nombre es obligatorio");
        return json(db.query("INSERT INTO projects (name) VALUES (?) RETURNING id, name, 0 AS total, 0 AS done").get(name), 201);
      },
    },

    "/api/projects/:id": {
      PATCH: async (req) => {
        const name = String((await body(req)).name ?? "").trim();
        if (!name) return bad("El nombre es obligatorio");
        db.query("UPDATE projects SET name = ? WHERE id = ?").run(name, req.params.id);
        return json({ ok: true });
      },
      DELETE: (req) => {
        db.query("DELETE FROM projects WHERE id = ?").run(req.params.id);
        return json({ ok: true });
      },
    },

    "/api/projects/:id/tasks": {
      GET: (req) => json((db.query(`${TASK_SELECT} WHERE t.project_id = ? ORDER BY t.id`).all(req.params.id) as Row[]).map(shape)),
      POST: async (req) => {
        const b = await body(req);
        const title = String(b.title ?? "").trim();
        if (!title) return bad("El título es obligatorio");
        const status = Object.hasOwn(STATUS_LABEL, b.status) ? b.status : "todo";
        const priority = Object.hasOwn(PRIORITY_LABEL, b.priority) ? b.priority : "media";
        const created = db.transaction(() => {
          const row = db
            .query("INSERT INTO tasks (project_id, title, description, status, priority, assignee) VALUES (?,?,?,?,?,?) RETURNING id")
            .get(req.params.id, title, String(b.description ?? ""), status, priority, String(b.assignee ?? "").trim()) as { id: number };
          addEntry(row.id, "change", null, "Tarea creada", String(b.author || "Tú"));
          return row.id;
        })();
        return json(getTask(created), 201);
      },
    },

    "/api/tasks/:id": {
      PATCH: async (req) => {
        const id = Number(req.params.id);
        const cur = db.query("SELECT * FROM tasks WHERE id = ?").get(id) as Row | null;
        if (!cur) return json({ error: "No encontrada" }, 404);
        const b = await body(req);
        const author = String(b.author || "Tú");

        const next = { title: cur.title, description: cur.description, status: cur.status, priority: cur.priority, assignee: cur.assignee };
        if (b.title !== undefined) next.title = String(b.title).trim();
        if (!next.title) return bad("El título es obligatorio");
        if (b.description !== undefined) next.description = String(b.description);
        if (b.status !== undefined) next.status = b.status;
        if (!Object.hasOwn(STATUS_LABEL, next.status)) return bad("Estado inválido");
        if (b.priority !== undefined) next.priority = b.priority;
        if (!Object.hasOwn(PRIORITY_LABEL, next.priority)) return bad("Prioridad inválida");
        if (b.assignee !== undefined) next.assignee = String(b.assignee).trim();

        let deps: number[] | null = null;
        if (Array.isArray(b.deps)) {
          deps = [...new Set(b.deps.map(Number))].filter((d) => d !== id);
          const found = db
            .query(`SELECT id FROM tasks WHERE project_id = ? AND id IN (${deps.map(() => "?").join(",") || "NULL"})`)
            .all(cur.project_id, ...deps);
          if (found.length !== deps.length) return bad("Dependencia inválida");
        }

        db.transaction(() => {
          db.query("UPDATE tasks SET title=?, description=?, status=?, priority=?, assignee=? WHERE id=?").run(
            next.title, next.description, next.status, next.priority, next.assignee, id,
          );
          const log = (text: string) => addEntry(id, "change", null, text, author);
          if (next.title !== cur.title) log(`Título: «${cur.title}» → «${next.title}»`);
          if (next.status !== cur.status) log(`Estado: ${STATUS_LABEL[cur.status]} → ${STATUS_LABEL[next.status]}`);
          if (next.priority !== cur.priority) log(`Prioridad: ${PRIORITY_LABEL[cur.priority]} → ${PRIORITY_LABEL[next.priority]}`);
          if (next.assignee !== cur.assignee) log(`Responsable: ${cur.assignee || "Sin asignar"} → ${next.assignee || "Sin asignar"}`);

          if (deps) {
            const before = (db.query("SELECT depends_on_id AS d FROM task_deps WHERE task_id = ?").all(id) as { d: number }[]).map((r) => r.d);
            const title = (d: number) => (db.query("SELECT title FROM tasks WHERE id = ?").get(d) as { title: string }).title;
            for (const d of deps.filter((x) => !before.includes(x))) {
              db.query("INSERT INTO task_deps (task_id, depends_on_id) VALUES (?,?)").run(id, d);
              log(`Ahora depende de «${title(d)}»`);
            }
            for (const d of before.filter((x) => !deps!.includes(x))) {
              db.query("DELETE FROM task_deps WHERE task_id = ? AND depends_on_id = ?").run(id, d);
              log(`Ya no depende de «${title(d)}»`);
            }
          }
        })();
        return json(getTask(id));
      },
      DELETE: (req) => {
        db.query("DELETE FROM tasks WHERE id = ?").run(req.params.id);
        return json({ ok: true });
      },
    },

    "/api/tasks/:id/thread": {
      GET: (req) => json(db.query("SELECT * FROM entries WHERE task_id = ? ORDER BY created_at, id").all(req.params.id)),
      POST: async (req) => {
        const b = await body(req);
        const text = String(b.body ?? "").trim();
        if (!text) return bad("La nota no puede estar vacía");
        const tag = b.tag ?? null;
        if (tag !== null && !TAGS.includes(tag)) return bad("Tag inválido");
        if (!getTask(req.params.id)) return json({ error: "No encontrada" }, 404);
        return json(addEntry(Number(req.params.id), "note", tag, text, String(b.author || "Tú")), 201);
      },
    },

    "/api/entries/:id": {
      PATCH: async (req) => {
        const b = await body(req);
        db.query("UPDATE entries SET resolved = ? WHERE id = ? AND tag = 'blocker'").run(b.resolved ? 1 : 0, req.params.id);
        return json({ ok: true });
      },
    },
  },
  fetch: () => new Response("No encontrado", { status: 404 }),
});

console.log(`HiloGrid listo en ${server.url}`);
