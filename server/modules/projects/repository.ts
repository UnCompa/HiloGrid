import { and, count, eq, sql } from "drizzle-orm";
import type { Project, Role, User } from "../../../shared/domain";
import type { Db } from "../../db";
import { projectMembers, projects, tasks, users } from "../../db/schema";

/** Proyectos visibles para el usuario, con su rol en cada uno. */
export function listProjects(db: Db, user: User): Project[] {
  const rows = db
    .select({
      id: projects.id,
      name: projects.name,
      total: count(tasks.id),
      done: sql<number>`coalesce(sum(${tasks.status} = 'done'), 0)`.mapWith(Number),
    })
    .from(projects)
    .leftJoin(tasks, eq(tasks.project_id, projects.id))
    .groupBy(projects.id)
    .orderBy(projects.id)
    .all();
  if (user.is_admin) return rows.map((p) => ({ ...p, role: "owner" }));
  const roles = new Map(
    db.select().from(projectMembers).where(eq(projectMembers.user_id, user.id)).all().map((m) => [m.project_id, m.role]),
  );
  return rows.filter((p) => roles.has(p.id)).map((p) => ({ ...p, role: roles.get(p.id)! }));
}

export function createProject(db: Db, user: User, name: string): Project {
  const id = db.transaction((tx) => {
    const { id } = tx.insert(projects).values({ name }).returning().get();
    tx.insert(projectMembers).values({ project_id: id, user_id: user.id, role: "owner" }).run();
    return id;
  });
  return { id, name, total: 0, done: 0, role: "owner" };
}

export const renameProject = (db: Db, id: number, name: string) => void db.update(projects).set({ name }).where(eq(projects.id, id)).run();
export const deleteProject = (db: Db, id: number) => void db.delete(projects).where(eq(projects.id, id)).run();

export const listMembers = (db: Db, projectId: number) =>
  db
    .select({ user_id: users.id, username: users.username, name: users.name, role: projectMembers.role })
    .from(projectMembers)
    .innerJoin(users, eq(users.id, projectMembers.user_id))
    .where(eq(projectMembers.project_id, projectId))
    .orderBy(users.name)
    .all();

export function setMember(db: Db, project_id: number, user_id: number, role: Role) {
  db.insert(projectMembers)
    .values({ project_id, user_id, role })
    .onConflictDoUpdate({ target: [projectMembers.project_id, projectMembers.user_id], set: { role } })
    .run();
}
export const removeMember = (db: Db, projectId: number, userId: number) =>
  db.delete(projectMembers).where(and(eq(projectMembers.project_id, projectId), eq(projectMembers.user_id, userId))).returning().all().length > 0;
