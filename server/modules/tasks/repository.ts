import { and, eq, getColumns, inArray, isNull, sql } from "drizzle-orm";
import type { Task } from "../../../shared/domain";
import type { Db } from "../../db";
import { projects, taskDeps, tasks } from "../../db/schema";

// `tasks.id` va escrito a mano: interpolado saldría sin calificar y la subconsulta usaría su propio `id`.
const { deleted_at: _, ...taskColumns } = getColumns(tasks);
const columns = {
  ...taskColumns,
  activity: sql<number>`(SELECT COUNT(*) FROM entries e WHERE e.task_id = tasks.id)`.mapWith(Number),
  blockers: sql<number>`(SELECT COUNT(*) FROM entries e WHERE e.task_id = tasks.id AND e.tag = 'blocker' AND e.resolved = 0)`.mapWith(Number),
  decisions: sql<number>`(SELECT COUNT(*) FROM entries e WHERE e.task_id = tasks.id AND e.tag = 'decision')`.mapWith(Number),
};

export async function listTasks(db: Db, projectId: number): Promise<Task[]> {
  const rows = await db.select(columns).from(tasks).where(and(eq(tasks.project_id, projectId), isNull(tasks.deleted_at))).orderBy(tasks.id);
  const links = await db
    .select({ task_id: taskDeps.task_id, depends_on_id: taskDeps.depends_on_id })
    .from(taskDeps)
    .innerJoin(tasks, eq(tasks.id, taskDeps.task_id))
    .where(and(eq(tasks.project_id, projectId), isNull(tasks.deleted_at)))
    .orderBy(taskDeps.depends_on_id);
  const deps = new Map<number, number[]>(rows.map((t) => [t.id, []]));
  // Los enlaces con tareas de la papelera se guardan, pero no se muestran.
  for (const link of links) if (deps.has(link.depends_on_id)) deps.get(link.task_id)!.push(link.depends_on_id);
  return rows.map((t) => ({ ...t, deps: deps.get(t.id)! }));
}

export async function getTask(db: Db, id: number): Promise<Task | null> {
  const [row] = await db.select(columns).from(tasks).where(and(eq(tasks.id, id), isNull(tasks.deleted_at)));
  if (!row) return null;
  const links = await db
    .select({ id: taskDeps.depends_on_id })
    .from(taskDeps)
    .innerJoin(tasks, eq(tasks.id, taskDeps.depends_on_id))
    .where(and(eq(taskDeps.task_id, id), isNull(tasks.deleted_at)))
    .orderBy(taskDeps.depends_on_id);
  return { ...row, deps: links.map((l) => l.id) };
}

export const trashTask = async (db: Db, id: number) => void (await db.update(tasks).set({ deleted_at: new Date().toISOString() }).where(eq(tasks.id, id)));

/** Títulos de las tareas de `ids` que pertenecen al proyecto. */
export const titlesInProject = async (db: Db, projectId: number, ids: number[]) =>
  new Map(
    (
      await db
        .select({ id: tasks.id, title: tasks.title })
        .from(tasks)
        .where(and(eq(tasks.project_id, projectId), inArray(tasks.id, ids), isNull(tasks.deleted_at)))
    ).map((t) => [t.id, t.title]),
  );

/** ¿Se llega a `target` siguiendo las dependencias desde `from`? Cuenta las tareas en la papelera: al restaurarlas no debe aparecer un ciclo. */
export async function dependsOn(db: Db, from: number[], target: number) {
  const seen = new Set<number>();
  let frontier = from;
  while (frontier.length) {
    if (frontier.includes(target)) return true;
    for (const id of frontier) seen.add(id);
    frontier = (await db.select({ id: taskDeps.depends_on_id }).from(taskDeps).where(inArray(taskDeps.task_id, frontier)))
      .map((r) => r.id)
      .filter((id) => !seen.has(id));
  }
  return false;
}

/** Tareas asignadas al usuario en los proyectos indicados, fuera de la papelera. */
export const listAssigned = async (db: Db, userId: number, projectIds: number[]) =>
  db
    .select({ ...columns, project_name: projects.name })
    .from(tasks)
    .innerJoin(projects, eq(projects.id, tasks.project_id))
    .where(and(eq(tasks.assignee_id, userId), inArray(tasks.project_id, projectIds), isNull(tasks.deleted_at)))
    .orderBy(tasks.id);
