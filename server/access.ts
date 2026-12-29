// Autorización: el único sitio que decide qué puede hacer cada usuario con un proyecto.
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { can, type Role, type User } from "../shared/domain";
import type { Db } from "./db";
import { entries, projectMembers, projects, tasks } from "./db/schema";
import { forbidden, notFound } from "./http";

/** Un proyecto en la papelera no existe salvo para quien lo pide con `trashed`. */
export async function roleIn(db: Db, user: User, projectId: number, trashed = false): Promise<Role | null> {
  const state = (trashed ? isNotNull : isNull)(projects.deleted_at);
  if (!(await db.select({ id: projects.id }).from(projects).where(and(eq(projects.id, projectId), state)))[0]) return null;
  if (user.is_admin) return "owner";
  const [member] = await db
    .select({ role: projectMembers.role })
    .from(projectMembers)
    .where(and(eq(projectMembers.project_id, projectId), eq(projectMembers.user_id, user.id)));
  return member?.role ?? null;
}

/** 404 si no es miembro (no revela que existe); 403 si su rol no alcanza. */
export async function requireProject(db: Db, user: User, projectId: number, needed: Role = "viewer", trashed = false) {
  const role = await roleIn(db, user, projectId, trashed);
  if (!role) throw notFound("projectNotFound");
  if (!can(role, needed)) throw forbidden();
  return role;
}

export async function requireTask(db: Db, user: User, taskId: number, needed: Role = "viewer", trashed = false) {
  const state = (trashed ? isNotNull : isNull)(tasks.deleted_at);
  const [task] = await db.select({ project_id: tasks.project_id }).from(tasks).where(and(eq(tasks.id, taskId), state));
  if (!task || !(await roleIn(db, user, task.project_id))) throw notFound("taskNotFound");
  await requireProject(db, user, task.project_id, needed);
  return task.project_id;
}

export async function requireEntry(db: Db, user: User, entryId: number, needed: Role) {
  const [entry] = await db.select({ task_id: entries.task_id }).from(entries).where(eq(entries.id, entryId));
  if (!entry) throw notFound("blockerNotFound");
  await requireTask(db, user, entry.task_id, needed);
}
