// Reglas de negocio de las tareas: permisos, validación y registro en el hilo. Las usan la API y el MCP.
import { and, eq } from "drizzle-orm";
import type { TaskPatch, User } from "../../../shared/domain";
import { CHANGE_ES as change } from "../../../shared/history";
import { requireProject, requireTask } from "../../access";
import type { Db } from "../../db";
import { taskDeps, tasks } from "../../db/schema";
import { badRequest } from "../../http";
import { notify } from "../notifications/repository";
import { listAssignees, listProjects } from "../projects/repository";
import { logChange } from "../thread/repository";
import { dependsOn, getTask, listAssigned, listTasks, titlesInProject, trashTask } from "./repository";

export type NewTask = Pick<typeof tasks.$inferInsert, "project_id" | "title" | "description" | "status" | "priority" | "assignee_id">;

/** Quién actúa: el usuario y el nombre con el que firma en el hilo. */
export type Actor = { user: User; author: string };

export async function projectTasks(db: Db, user: User, projectId: number) {
  await requireProject(db, user, projectId);
  return listTasks(db, projectId);
}

/** Visibilidad según listProjects: quien ya no es miembro, o un proyecto en la papelera, no aparece. */
export const myTasks = async (db: Db, user: User) => listAssigned(db, user.id, (await listProjects(db, user)).map((p) => p.id));

/** Nombre que acompaña a `assignee_id`; falla si ese usuario no puede ser responsable en el proyecto. */
async function assigneeName(db: Db, projectId: number, userId: number | null | undefined) {
  if (userId == null) return "";
  const found = (await listAssignees(db, projectId)).find((u) => u.user_id === userId);
  if (!found) throw badRequest("invalidAssignee");
  return found.name;
}

async function notifyAssigned(db: Db, { user, author }: Actor, task_id: number, assignee_id: number | null | undefined) {
  if (assignee_id != null && assignee_id !== user.id) await notify(db, [assignee_id], { task_id, kind: "assigned", actor: author });
}

export async function removeTask(db: Db, user: User, id: number) {
  await requireTask(db, user, id, "editor");
  await trashTask(db, id);
}

export async function createTask(db: Db, actor: Actor, values: NewTask) {
  const { user, author } = actor;
  await requireProject(db, user, values.project_id, "editor");
  const assignee = await assigneeName(db, values.project_id, values.assignee_id);
  const [{ id }] = await db.insert(tasks).values({ ...values, assignee }).returning();
  await logChange(db, id, change.created, author);
  await notifyAssigned(db, actor, id, values.assignee_id);
  return getTask(db, id);
}

export async function updateTask(db: Db, actor: Actor, id: number, { deps, ...fields }: TaskPatch) {
  const { user, author } = actor;
  await requireTask(db, user, id, "editor");
  const current = (await getTask(db, id))!;
  const next = { ...current, ...fields };
  const nextDeps = deps && [...new Set(deps)].filter((d) => d !== id);
  const added = nextDeps?.filter((d) => !current.deps.includes(d)) ?? [];
  const removed = nextDeps ? current.deps.filter((d) => !nextDeps.includes(d)) : [];

  const titles = await titlesInProject(db, current.project_id, [...added, ...removed]);
  if (added.some((d) => !titles.has(d))) throw badRequest("invalidDependency");
  if (await dependsOn(db, added, id)) throw badRequest("circularDependency");

  // Se valida solo al cambiar: quien salió del proyecto sigue figurando. `null` también borra el texto heredado.
  const reassigned = fields.assignee_id !== undefined && (fields.assignee_id !== current.assignee_id || (fields.assignee_id === null && current.assignee !== ""));
  const assignee = reassigned ? await assigneeName(db, current.project_id, fields.assignee_id) : current.assignee;

  const { title, description, status, priority, assignee_id } = next;
  await db.update(tasks).set({ title, description, status, priority, assignee_id, assignee }).where(eq(tasks.id, id));
  const log = (text: string) => logChange(db, id, text, author);
  if (title !== current.title) await log(change.title(current.title, title));
  if (status !== current.status) await log(change.status(current.status, status));
  if (priority !== current.priority) await log(change.priority(current.priority, priority));
  if (reassigned) await log(change.assignee(current.assignee, assignee));
  if (reassigned && assignee_id !== current.assignee_id) await notifyAssigned(db, actor, id, assignee_id);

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
