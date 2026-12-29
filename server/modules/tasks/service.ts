// Reglas de negocio de las tareas: permisos, validación y registro en el hilo. Las usan la API y el MCP.
import { and, eq } from "drizzle-orm";
import type { TaskPatch, User } from "../../../shared/domain";
import { CHANGE_ES as change } from "../../../shared/history";
import { requireProject, requireTask } from "../../access";
import type { Db } from "../../db";
import { taskDeps, tasks } from "../../db/schema";
import { badRequest } from "../../http";
import { logChange } from "../thread/repository";
import { dependsOn, getTask, listTasks, titlesInProject, trashTask } from "./repository";

export type NewTask = Pick<typeof tasks.$inferInsert, "project_id" | "title" | "description" | "status" | "priority" | "assignee">;

/** Quién actúa: el usuario y el nombre con el que firma en el hilo. */
export type Actor = { user: User; author: string };

export async function projectTasks(db: Db, user: User, projectId: number) {
  await requireProject(db, user, projectId);
  return listTasks(db, projectId);
}

export async function removeTask(db: Db, user: User, id: number) {
  await requireTask(db, user, id, "editor");
  await trashTask(db, id);
}

export async function createTask(db: Db, { user, author }: Actor, values: NewTask) {
  await requireProject(db, user, values.project_id, "editor");
  const [{ id }] = await db.insert(tasks).values(values).returning();
  await logChange(db, id, change.created, author);
  return getTask(db, id);
}

export async function updateTask(db: Db, { user, author }: Actor, id: number, { deps, ...fields }: TaskPatch) {
  await requireTask(db, user, id, "editor");
  const current = (await getTask(db, id))!;
  const next = { ...current, ...fields };
  const nextDeps = deps && [...new Set(deps)].filter((d) => d !== id);
  const added = nextDeps?.filter((d) => !current.deps.includes(d)) ?? [];
  const removed = nextDeps ? current.deps.filter((d) => !nextDeps.includes(d)) : [];

  const titles = await titlesInProject(db, current.project_id, [...added, ...removed]);
  if (added.some((d) => !titles.has(d))) throw badRequest("invalidDependency");
  if (await dependsOn(db, added, id)) throw badRequest("circularDependency");

  const { title, description, status, priority, assignee } = next;
  await db.update(tasks).set({ title, description, status, priority, assignee }).where(eq(tasks.id, id));
  const log = (text: string) => logChange(db, id, text, author);
  if (title !== current.title) await log(change.title(current.title, title));
  if (status !== current.status) await log(change.status(current.status, status));
  if (priority !== current.priority) await log(change.priority(current.priority, priority));
  if (assignee !== current.assignee) await log(change.assignee(current.assignee, assignee));

  for (const d of added) {
    await db.insert(taskDeps).values({ task_id: id, depends_on_id: d });
    await log(change.depends(titles.get(d)!));
  }
  for (const d of removed) {
    await db.delete(taskDeps).where(and(eq(taskDeps.task_id, id), eq(taskDeps.depends_on_id, d)));
    await log(change.undepends(titles.get(d)!));
  }
  return getTask(db, id);
}
