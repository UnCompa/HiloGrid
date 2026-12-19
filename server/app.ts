import { Hono } from "hono";
import type { Db, Row } from "./db";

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

/** API REST de HiloGrid. Solo usa APIs web estándar: corre igual en Bun y en Node. */
export function createApp(db: Db) {
  const app = new Hono();

  const getTask = (id: number | string) => {
    const r = db.get(`${TASK_SELECT} WHERE t.id = ?`, Number(id));
    return r ? shape(r) : null;
  };
  const addEntry = (taskId: number, kind: "note" | "change", tag: string | null, text: string, author: string) =>
    db.get("INSERT INTO entries (task_id, kind, tag, body, author) VALUES (?,?,?,?,?) RETURNING *", taskId, kind, tag, text, author);
  const readBody = async (req: { json(): Promise<any> }) => ((await req.json().catch(() => ({}))) ?? {}) as Row;
  const bad = (msg: string) => Response.json({ error: msg }, { status: 400 });

  // ---------- Proyectos ----------
  app.get("/api/projects", (c) =>
    c.json(
      db.all(
        `SELECT p.id, p.name, COUNT(t.id) AS total, COALESCE(SUM(t.status = 'done'), 0) AS done
         FROM projects p LEFT JOIN tasks t ON t.project_id = p.id GROUP BY p.id ORDER BY p.id`,
      ),
    ),
  );

  app.post("/api/projects", async (c) => {
    const name = String((await readBody(c.req)).name ?? "").trim();
    if (!name) return bad("El nombre es obligatorio");
    return c.json(db.get("INSERT INTO projects (name) VALUES (?) RETURNING id, name, 0 AS total, 0 AS done", name), 201);
  });

  app.patch("/api/projects/:id", async (c) => {
    const name = String((await readBody(c.req)).name ?? "").trim();
    if (!name) return bad("El nombre es obligatorio");
    db.run("UPDATE projects SET name = ? WHERE id = ?", name, Number(c.req.param("id")));
    return c.json({ ok: true });
  });

  app.delete("/api/projects/:id", (c) => {
    db.run("DELETE FROM projects WHERE id = ?", Number(c.req.param("id")));
    return c.json({ ok: true });
  });

  // ---------- Tareas ----------
  app.get("/api/projects/:id/tasks", (c) =>
    c.json(db.all(`${TASK_SELECT} WHERE t.project_id = ? ORDER BY t.id`, Number(c.req.param("id"))).map(shape)),
  );

  app.post("/api/projects/:id/tasks", async (c) => {
    const b = await readBody(c.req);
    const title = String(b.title ?? "").trim();
    if (!title) return bad("El título es obligatorio");
    const status = Object.hasOwn(STATUS_LABEL, b.status) ? b.status : "todo";
    const priority = Object.hasOwn(PRIORITY_LABEL, b.priority) ? b.priority : "media";
    const projectId = Number(c.req.param("id"));
    if (!db.get("SELECT id FROM projects WHERE id = ?", projectId)) return c.json({ error: "Proyecto no encontrado" }, 404);
    const id = db.transaction(() => {
      const row = db.get<{ id: number }>(
        "INSERT INTO tasks (project_id, title, description, status, priority, assignee) VALUES (?,?,?,?,?,?) RETURNING id",
        projectId, title, String(b.description ?? ""), status, priority, String(b.assignee ?? "").trim(),
      )!;
      addEntry(row.id, "change", null, "Tarea creada", String(b.author || "Tú"));
      return row.id;
    });
    return c.json(getTask(id), 201);
  });

  app.patch("/api/tasks/:id", async (c) => {
    const id = Number(c.req.param("id"));
    const cur = db.get("SELECT * FROM tasks WHERE id = ?", id);
    if (!cur) return c.json({ error: "No encontrada" }, 404);
    const b = await readBody(c.req);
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
      deps = [...new Set<number>(b.deps.map(Number))].filter((d) => d !== id);
      const found = db.all(
        `SELECT id FROM tasks WHERE project_id = ? AND id IN (${deps.map(() => "?").join(",") || "NULL"})`,
        cur.project_id, ...deps,
      );
      if (found.length !== deps.length) return bad("Dependencia inválida");
    }

    db.transaction(() => {
      db.run(
        "UPDATE tasks SET title=?, description=?, status=?, priority=?, assignee=? WHERE id=?",
        next.title, next.description, next.status, next.priority, next.assignee, id,
      );
      const log = (text: string) => addEntry(id, "change", null, text, author);
      if (next.title !== cur.title) log(`Título: «${cur.title}» → «${next.title}»`);
      if (next.status !== cur.status) log(`Estado: ${STATUS_LABEL[cur.status]} → ${STATUS_LABEL[next.status]}`);
      if (next.priority !== cur.priority) log(`Prioridad: ${PRIORITY_LABEL[cur.priority]} → ${PRIORITY_LABEL[next.priority]}`);
      if (next.assignee !== cur.assignee) log(`Responsable: ${cur.assignee || "Sin asignar"} → ${next.assignee || "Sin asignar"}`);

      if (deps) {
        const before = db.all<{ d: number }>("SELECT depends_on_id AS d FROM task_deps WHERE task_id = ?", id).map((r) => r.d);
        const title = (d: number) => db.get<{ title: string }>("SELECT title FROM tasks WHERE id = ?", d)!.title;
        for (const d of deps.filter((x) => !before.includes(x))) {
          db.run("INSERT INTO task_deps (task_id, depends_on_id) VALUES (?,?)", id, d);
          log(`Ahora depende de «${title(d)}»`);
        }
        for (const d of before.filter((x) => !deps!.includes(x))) {
          db.run("DELETE FROM task_deps WHERE task_id = ? AND depends_on_id = ?", id, d);
          log(`Ya no depende de «${title(d)}»`);
        }
      }
    });
    return c.json(getTask(id));
  });

  app.delete("/api/tasks/:id", (c) => {
    db.run("DELETE FROM tasks WHERE id = ?", Number(c.req.param("id")));
    return c.json({ ok: true });
  });

  // ---------- Hilo ----------
  app.get("/api/tasks/:id/thread", (c) =>
    c.json(db.all("SELECT * FROM entries WHERE task_id = ? ORDER BY created_at, id", Number(c.req.param("id")))),
  );

  app.post("/api/tasks/:id/thread", async (c) => {
    const b = await readBody(c.req);
    const text = String(b.body ?? "").trim();
    if (!text) return bad("La nota no puede estar vacía");
    const tag = b.tag ?? null;
    if (tag !== null && !TAGS.includes(tag)) return bad("Tag inválido");
    const id = Number(c.req.param("id"));
    if (!getTask(id)) return c.json({ error: "No encontrada" }, 404);
    return c.json(addEntry(id, "note", tag, text, String(b.author || "Tú")), 201);
  });

  app.patch("/api/entries/:id", async (c) => {
    const b = await readBody(c.req);
    db.run("UPDATE entries SET resolved = ? WHERE id = ? AND tag = 'blocker'", b.resolved ? 1 : 0, Number(c.req.param("id")));
    return c.json({ ok: true });
  });

  app.notFound((c) => (c.req.path.startsWith("/api/") ? c.json({ error: "No encontrado" }, 404) : c.text("No encontrado", 404)));
  return app;
}
