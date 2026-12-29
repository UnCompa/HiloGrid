// Autorización: el único sitio que decide qué puede hacer cada usuario con un proyecto.
import { and, eq } from "drizzle-orm";
import { can, type Role, type User } from "../shared/domain";
import type { Db } from "./db";
import { entries, projectMembers, projects, tasks } from "./db/schema";
import { forbidden, notFound } from "./http";

export function roleIn(db: Db, user: User, projectId: number): Role | null {
  if (!db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).get()) return null;
  if (user.is_admin) return "owner";
  const member = db
    .select({ role: projectMembers.role })
    .from(projectMembers)
    .where(and(eq(projectMembers.project_id, projectId), eq(projectMembers.user_id, user.id)))
    .get();
  return member?.role ?? null;
}

/** 404 si no es miembro (no revela que existe); 403 si su rol no alcanza. */
export function requireProject(db: Db, user: User, projectId: number, needed: Role = "viewer") {
  const role = roleIn(db, user, projectId);
  if (!role) throw notFound("Proyecto no encontrado");
  if (!can(role, needed)) throw forbidden();
  return role;
}

export function requireTask(db: Db, user: User, taskId: number, needed: Role = "viewer") {
  const task = db.select({ project_id: tasks.project_id }).from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task || !roleIn(db, user, task.project_id)) throw notFound("Tarea no encontrada");
  requireProject(db, user, task.project_id, needed);
}

export function requireEntry(db: Db, user: User, entryId: number, needed: Role) {
  const entry = db.select({ task_id: entries.task_id }).from(entries).where(eq(entries.id, entryId)).get();
  if (!entry) throw notFound("Bloqueo no encontrado");
  requireTask(db, user, entry.task_id, needed);
}
