import { and, count, desc, eq, inArray, isNull, ne, type SQL } from "drizzle-orm";
import { type Overview, STATUS_KEYS, type Status, type User } from "../../../shared/domain";
import type { Db } from "../../db";
import { entries, projectMembers, tasks, users } from "../../db/schema";
import { listProjects } from "../projects/repository";

/** Cuántas entradas se devuelven de cada lista. */
const SHOWN = 15;

/** Solo proyectos visibles (listProjects decide permisos y deja fuera los de la papelera) y tareas fuera de ella. */
export async function getOverview(db: Db, user: User): Promise<Overview> {
  const visible = await listProjects(db, user);
  const ids = visible.map((p) => p.id);
  const live = and(inArray(tasks.project_id, ids), isNull(tasks.deleted_at));

  const counts = await db
    .select({ project_id: tasks.project_id, status: tasks.status, n: count() })
    .from(tasks)
    .where(live)
    .groupBy(tasks.project_id, tasks.status);
  const members = await db
    .select({ project_id: projectMembers.project_id, user_id: users.id, name: users.name })
    .from(projectMembers)
    .innerJoin(users, eq(users.id, projectMembers.user_id))
    .where(inArray(projectMembers.project_id, ids))
    .orderBy(users.name);

  const list = (filter?: SQL, limit = SHOWN) =>
    db
      .select({
        id: entries.id,
        task_id: entries.task_id,
        kind: entries.kind,
        tag: entries.tag,
        body: entries.body,
        author: entries.author,
        created_at: entries.created_at,
        project_id: tasks.project_id,
        task_title: tasks.title,
      })
      .from(entries)
      .innerJoin(tasks, eq(tasks.id, entries.task_id))
      .where(and(live, filter))
      .orderBy(desc(entries.created_at), desc(entries.id))
      .limit(limit);
  const total = async (filter?: SQL) =>
    (await db.select({ n: count() }).from(entries).innerJoin(tasks, eq(tasks.id, entries.task_id)).where(and(live, filter)))[0].n;

  const openBlocker = and(eq(entries.tag, "blocker"), eq(entries.resolved, 0));
  // Un siguiente paso de una tarea ya completada no es pendiente.
  const pendingNext = and(eq(entries.tag, "next"), ne(tasks.status, "done"));

  return {
    projects: visible.map(({ id, name, role }) => ({
      id,
      name,
      role,
      status: Object.fromEntries(
        STATUS_KEYS.map((s) => [s, counts.find((c) => c.project_id === id && c.status === s)?.n ?? 0]),
      ) as Record<Status, number>,
      members: members.filter((m) => m.project_id === id).map(({ user_id, name }) => ({ user_id, name })),
    })),
    blockers: await list(openBlocker),
    blockersTotal: await total(openBlocker),
    next: await list(pendingNext),
    nextTotal: await total(pendingNext),
    activity: await list(),
  };
}

/** Lo mínimo de cada tarea visible (fuera de la papelera) para el buscador de la paleta. */
// shortcut: devuelve todas y filtra el cliente; con miles de tareas, filtrar aquí.
export async function listTaskRefs(db: Db, user: User) {
  const ids = (await listProjects(db, user)).map((p) => p.id);
  return db
    .select({ id: tasks.id, project_id: tasks.project_id, title: tasks.title, status: tasks.status })
    .from(tasks)
    .where(and(inArray(tasks.project_id, ids), isNull(tasks.deleted_at)))
    .orderBy(desc(tasks.id));
}
