import { Hono } from "hono";
import { LIMITS, PRIORITY_KEYS, STATUS_KEYS, type TaskPatch } from "../../../shared/domain";
import type { Store } from "../../db";
import { type Body, badRequest, idParam, MAX_ID, oneOf, readBody, required, text } from "../../http";
import type { AuthEnv } from "../auth/middleware";
import { createTask, myTasks, projectTasks, removeTask, updateTask } from "./service";

const TITLE_REQUIRED = "titleRequired";

/** Campos editables presentes en el cuerpo, ya validados. */
function taskFields(body: Body): TaskPatch {
  const fields: TaskPatch = {
    title: body.title === undefined ? undefined : required(body, "title", LIMITS.title, TITLE_REQUIRED),
    description: text(body, "description", LIMITS.description),
    status: oneOf(body, "status", STATUS_KEYS, "invalidStatus"),
    priority: oneOf(body, "priority", PRIORITY_KEYS, "invalidPriority"),
  };
  // El texto libre ya no se acepta: mejor un error que perder el dato en silencio.
  if (body.assignee !== undefined) throw badRequest("assigneeById");
  const who = body.assignee_id;
  if (who !== undefined) {
    if (who !== null && !(Number.isSafeInteger(who) && (who as number) > 0 && (who as number) <= MAX_ID)) throw badRequest("invalidAssignee");
    fields.assignee_id = who as number | null;
  }
  if (body.deps !== undefined) {
    if (!Array.isArray(body.deps) || !body.deps.every((d) => Number.isSafeInteger(d) && d > 0 && d <= MAX_ID)) throw badRequest("invalidDependency");
    fields.deps = body.deps as number[];
  }
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
}

export const taskRoutes = (store: Store) =>
  new Hono<AuthEnv>()
    .get("/projects/:id/tasks", async (c) => {
      const id = idParam(c);
      return c.json(await store.tx((db) => projectTasks(db, c.var.user, id)));
    })
    .get("/tasks/mine", async (c) => c.json(await store.tx((db) => myTasks(db, c.var.user))))
    .post("/projects/:id/tasks", async (c) => {
      const body = await readBody(c);
      const fields = taskFields(body);
      const title = required(body, "title", LIMITS.title, TITLE_REQUIRED);
      const { description, status, priority, assignee_id } = fields;
      const actor = { user: c.var.user, author: c.var.user.name };
      const values = { project_id: idParam(c), title, description, status, priority, assignee_id };
      return c.json(await store.tx((db) => createTask(db, actor, values)), 201);
    })
    .patch("/tasks/:id", async (c) => {
      const patch = taskFields(await readBody(c));
      const id = idParam(c);
      return c.json(await store.tx((db) => updateTask(db, { user: c.var.user, author: c.var.user.name }, id, patch)));
    })
    .delete("/tasks/:id", async (c) => {
      const id = idParam(c);
      await store.tx((db) => removeTask(db, c.var.user, id));
      return c.json({ ok: true });
    });
