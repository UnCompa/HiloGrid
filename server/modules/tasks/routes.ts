import { Hono } from "hono";
import { LIMITS, PRIORITY_KEYS, STATUS_KEYS, type TaskPatch } from "../../../shared/domain";
import type { Db } from "../../db";
import { type Body, badRequest, idParam, oneOf, readBody, required, text } from "../../http";
import type { AuthEnv } from "../auth/middleware";
import { createTask, projectTasks, removeTask, updateTask } from "./service";

const TITLE_REQUIRED = "El título es obligatorio";

/** Campos editables presentes en el cuerpo, ya validados. */
function taskFields(body: Body): TaskPatch {
  const fields: TaskPatch = {
    title: body.title === undefined ? undefined : required(body, "title", LIMITS.title, TITLE_REQUIRED),
    description: text(body, "description", LIMITS.description, "Descripción"),
    status: oneOf(body, "status", STATUS_KEYS, "Estado inválido"),
    priority: oneOf(body, "priority", PRIORITY_KEYS, "Prioridad inválida"),
    assignee: text(body, "assignee", LIMITS.person, "Responsable"),
  };
  if (body.deps !== undefined) {
    if (!Array.isArray(body.deps) || !body.deps.every((d) => Number.isSafeInteger(d) && d > 0)) throw badRequest("Dependencia inválida");
    fields.deps = body.deps as number[];
  }
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
}

export const taskRoutes = (db: Db) =>
  new Hono<AuthEnv>()
    .get("/projects/:id/tasks", (c) => c.json(projectTasks(db, c.var.user, idParam(c))))
    .post("/projects/:id/tasks", async (c) => {
      const body = await readBody(c);
      const fields = taskFields(body);
      const title = required(body, "title", LIMITS.title, TITLE_REQUIRED);
      const { description, status, priority, assignee } = fields;
      const actor = { user: c.var.user, author: c.var.user.name };
      return c.json(createTask(db, actor, { project_id: idParam(c), title, description, status, priority, assignee }), 201);
    })
    .patch("/tasks/:id", async (c) => {
      const body = await readBody(c);
      return c.json(updateTask(db, { user: c.var.user, author: c.var.user.name }, idParam(c), taskFields(body)));
    })
    .delete("/tasks/:id", (c) => {
      removeTask(db, c.var.user, idParam(c));
      return c.json({ ok: true });
    });
