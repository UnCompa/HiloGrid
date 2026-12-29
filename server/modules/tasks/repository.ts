import { and, eq, getColumns, inArray, sql } from "drizzle-orm";
import type { Task } from "../../../shared/domain";
import type { Db } from "../../db";
import { taskDeps, tasks } from "../../db/schema";

// `tasks.id` va escrito a mano: interpolado saldría sin calificar y la subconsulta usaría su propio `id`.
const columns = {
  ...getColumns(tasks),
  activity: sql<number>`(SELECT COUNT(*) FROM entries e WHERE e.task_id = tasks.id)`.mapWith(Number),
  blockers: sql<number>`(SELECT COUNT(*) FROM entries e WHERE e.task_id = tasks.id AND e.tag = 'blocker' AND e.resolved = 0)`.mapWith(Number),
  decisions: sql<number>`(SELECT COUNT(*) FROM entries e WHERE e.task_id = tasks.id AND e.tag = 'decision')`.mapWith(Number),
};

export async function listTasks(db: Db, projectId: number): Promise<Task[]> {
  const rows = await db.select(columns).from(tasks).where(eq(tasks.project_id, projectId)).orderBy(tasks.id);
  const links = await db
    .select({ task_id: taskDeps.task_id, depends_on_id: taskDeps.depends_on_id })
    .from(taskDeps)
    .innerJoin(tasks, eq(tasks.id, taskDeps.task_id))
    .where(eq(tasks.project_id, projectId))
    .orderBy(taskDeps.depends_on_id);
  const deps = new Map<number, number[]>(rows.map((t) => [t.id, []]));
  for (const link of links) deps.get(link.task_id)!.push(link.depends_on_id);
  return rows.map((t) => ({ ...t, deps: deps.get(t.id)! }));
}

export async function getTask(db: Db, id: number): Promise<Task | null> {
  const [row] = await db.select(columns).from(tasks).where(eq(tasks.id, id));
  if (!row) return null;
  const links = await db.select({ id: taskDeps.depends_on_id }).from(taskDeps).where(eq(taskDeps.task_id, id)).orderBy(taskDeps.depends_on_id);
  return { ...row, deps: links.map((l) => l.id) };
}

export const deleteTask = async (db: Db, id: number) => void (await db.delete(tasks).where(eq(tasks.id, id)));

/** Títulos de las tareas de `ids` que pertenecen al proyecto. */
export const titlesInProject = async (db: Db, projectId: number, ids: number[]) =>
  new Map(
    (
      await db
        .select({ id: tasks.id, title: tasks.title })
        .from(tasks)
        .where(and(eq(tasks.project_id, projectId), inArray(tasks.id, ids)))
    ).map((t) => [t.id, t.title]),
  );

/** ¿Se llega a `target` siguiendo las dependencias desde `from`? */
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
