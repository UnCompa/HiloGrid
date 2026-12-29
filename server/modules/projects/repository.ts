import { and, count, eq, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { Project, Role, User } from "../../../shared/domain";
import type { Db } from "../../db";
import { projectMembers, projects, tasks, users } from "../../db/schema";

/** Proyectos visibles para el usuario, con su rol en cada uno. */
export async function listProjects(db: Db, user: User): Promise<Project[]> {
  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      total: count(tasks.id),
      done: sql<number>`count(case when ${tasks.status} = 'done' then 1 end)`.mapWith(Number),
    })
    .from(projects)
    .leftJoin(tasks, and(eq(tasks.project_id, projects.id), isNull(tasks.deleted_at)))
    .where(isNull(projects.deleted_at))
    .groupBy(projects.id)
    .orderBy(projects.id);
  if (user.is_admin) return rows.map((p) => ({ ...p, role: "owner" }));
  const roles = new Map(
    (await db.select().from(projectMembers).where(eq(projectMembers.user_id, user.id))).map((m) => [m.project_id, m.role]),
  );
  return rows.filter((p) => roles.has(p.id)).map((p) => ({ ...p, role: roles.get(p.id)! }));
}

export async function createProject(db: Db, user: User, name: string): Promise<Project> {
  const [{ id }] = await db.insert(projects).values({ name }).returning();
  await db.insert(projectMembers).values({ project_id: id, user_id: user.id, role: "owner" });
  return { id, name, total: 0, done: 0, role: "owner" };
}

export const renameProject = async (db: Db, id: number, name: string) => void (await db.update(projects).set({ name }).where(eq(projects.id, id)));
/** A la papelera. Sus tareas no se marcan: así, al restaurar, las que ya estaban en la papelera siguen allí. */
export const trashProject = async (db: Db, id: number) =>
  void (await db.update(projects).set({ deleted_at: new Date().toISOString() }).where(eq(projects.id, id)));

export const listMembers = async (db: Db, projectId: number) =>
  db
    .select({ user_id: users.id, username: users.username, name: users.name, role: projectMembers.role })
    .from(projectMembers)
    .innerJoin(users, eq(users.id, projectMembers.user_id))
    .where(eq(projectMembers.project_id, projectId))
    .orderBy(users.name);

export async function setMember(db: Db, project_id: number, user_id: number, role: Role) {
  await db
    .insert(projectMembers)
    .values({ project_id, user_id, role })
    .onConflictDoUpdate({ target: [projectMembers.project_id, projectMembers.user_id], set: { role } });
}
export const removeMember = async (db: Db, projectId: number, userId: number) =>
  (await db.delete(projectMembers).where(and(eq(projectMembers.project_id, projectId), eq(projectMembers.user_id, userId))).returning()).length > 0;

/** A quién se le puede asignar una tarea del proyecto: sus miembros y los administradores. */
export const listAssignees = async (db: Db, projectId: number) =>
  db
    .select({ user_id: users.id, username: users.username, name: users.name })
    .from(users)
    .leftJoin(projectMembers, and(eq(projectMembers.user_id, users.id), eq(projectMembers.project_id, projectId)))
    .where(or(eq(users.is_admin, true), isNotNull(projectMembers.user_id)))
    .orderBy(users.name, users.id);
