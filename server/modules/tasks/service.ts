// Reglas de negocio de las tareas: permisos, validación y registro en el hilo. Las usan la API y el MCP.
import { and, eq } from "drizzle-orm";
import { PRIORITY_LABEL, STATUS_LABEL, type TaskPatch, type User } from "../../../shared/domain";
import { requireProject, requireTask } from "../../access";
import type { Db } from "../../db";
import { taskDeps, tasks } from "../../db/schema";
import { badRequest } from "../../http";
import { logChange } from "../thread/repository";
import { deleteTask, dependsOn, getTask, listTasks, titlesInProject } from "./repository";

export type NewTask = Pick<typeof tasks.$inferInsert, "project_id" | "title" | "description" | "status" | "priority" | "assignee">;

/** Quién actúa: el usuario y el nombre con el que firma en el hilo. */
export type Actor = { user: User; author: string };

export function projectTasks(db: Db, user: User, projectId: number) {
  requireProject(db, user, projectId);
  return listTasks(db, projectId);
}

export function removeTask(db: Db, user: User, id: number) {
  requireTask(db, user, id, "editor");
  deleteTask(db, id);
}

export function createTask(db: Db, { user, author }: Actor, values: NewTask) {
  requireProject(db, user, values.project_id, "editor");
  const id = db.transaction((tx) => {
    const row = tx.insert(tasks).values(values).returning().get();
    logChange(tx, row.id, "Tarea creada", author);
    return row.id;
  });
  return getTask(db, id);
}

export function updateTask(db: Db, { user, author }: Actor, id: number, { deps, ...fields }: TaskPatch) {
  requireTask(db, user, id, "editor");
  const current = getTask(db, id)!;
  const next = { ...current, ...fields };
  const nextDeps = deps && [...new Set(deps)].filter((d) => d !== id);
  const added = nextDeps?.filter((d) => !current.deps.includes(d)) ?? [];
  const removed = nextDeps ? current.deps.filter((d) => !nextDeps.includes(d)) : [];

  const titles = titlesInProject(db, current.project_id, [...added, ...removed]);
  if (added.some((d) => !titles.has(d))) throw badRequest("Dependencia inválida");
  if (dependsOn(db, added, id)) throw badRequest("Dependencia circular: esa tarea ya depende de esta");

  db.transaction((tx) => {
    const { title, description, status, priority, assignee } = next;
    tx.update(tasks).set({ title, description, status, priority, assignee }).where(eq(tasks.id, id)).run();
    const log = (text: string) => logChange(tx, id, text, author);
    if (title !== current.title) log(`Título: «${current.title}» → «${title}»`);
    if (status !== current.status) log(`Estado: ${STATUS_LABEL[current.status]} → ${STATUS_LABEL[status]}`);
    if (priority !== current.priority) log(`Prioridad: ${PRIORITY_LABEL[current.priority]} → ${PRIORITY_LABEL[priority]}`);
    if (assignee !== current.assignee) log(`Responsable: ${current.assignee || "Sin asignar"} → ${assignee || "Sin asignar"}`);

    for (const d of added) {
      tx.insert(taskDeps).values({ task_id: id, depends_on_id: d }).run();
      log(`Ahora depende de «${titles.get(d)}»`);
    }
    for (const d of removed) {
      tx.delete(taskDeps).where(and(eq(taskDeps.task_id, id), eq(taskDeps.depends_on_id, d))).run();
      log(`Ya no depende de «${titles.get(d)}»`);
    }
  });
  return getTask(db, id);
}
