import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { can, type Role, type Trash, type User } from "../../../shared/domain";
import type { Db } from "../../db";
import { projectMembers, projects, tasks } from "../../db/schema";

/** Lo mismo que hace falta para eliminar: propietario para un proyecto, editor para una tarea. */
export async function listTrash(db: Db, user: User): Promise<Trash> {
  const members = user.is_admin ? [] : await db.select().from(projectMembers).where(eq(projectMembers.user_id, user.id));
  const roles = new Map(members.map((m) => [m.project_id, m.role]));
  const allowed = (projectId: number, needed: Role) => user.is_admin || can(roles.get(projectId) ?? "viewer", needed);

  const trashedProjects = await db
    .select({ id: projects.id, name: projects.name, deleted_at: projects.deleted_at })
    .from(projects)
    .where(isNotNull(projects.deleted_at))
    .orderBy(desc(projects.deleted_at));
  // Las tareas de un proyecto en la papelera vuelven (o se van) con él: no se listan aparte.
  const trashedTasks = await db
    .select({ id: tasks.id, title: tasks.title, project_id: projects.id, project_name: projects.name, deleted_at: tasks.deleted_at })
    .from(tasks)
    .innerJoin(projects, eq(projects.id, tasks.project_id))
    .where(and(isNotNull(tasks.deleted_at), isNull(projects.deleted_at)))
    .orderBy(desc(tasks.deleted_at));
  return {
    projects: trashedProjects.filter((p) => allowed(p.id, "owner")).map((p) => ({ ...p, deleted_at: p.deleted_at! })),
    tasks: trashedTasks.filter((t) => allowed(t.project_id, "editor")).map(({ project_id: _, ...t }) => ({ ...t, deleted_at: t.deleted_at! })),
  };
}

export const restoreProject = async (db: Db, id: number) => void (await db.update(projects).set({ deleted_at: null }).where(eq(projects.id, id)));
export const restoreTask = async (db: Db, id: number) => void (await db.update(tasks).set({ deleted_at: null }).where(eq(tasks.id, id)));
// Borrado definitivo: las claves foráneas arrastran tareas, hilos, miembros y dependencias.
export const purgeProject = async (db: Db, id: number) => void (await db.delete(projects).where(eq(projects.id, id)));
export const purgeTask = async (db: Db, id: number) => void (await db.delete(tasks).where(eq(tasks.id, id)));
