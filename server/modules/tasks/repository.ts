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
  deps: sql<string | null>`(SELECT group_concat(depends_on_id) FROM task_deps d WHERE d.task_id = tasks.id)`,
};

const toTask = <T extends { deps: string | null }>(row: T) => ({ ...row, deps: row.deps ? row.deps.split(",").map(Number) : [] });

export const listTasks = (db: Db, projectId: number): Task[] =>
  db.select(columns).from(tasks).where(eq(tasks.project_id, projectId)).orderBy(tasks.id).all().map(toTask);

export function getTask(db: Db, id: number): Task | null {
  const row = db.select(columns).from(tasks).where(eq(tasks.id, id)).get();
  return row ? toTask(row) : null;
}

export const deleteTask = (db: Db, id: number) => void db.delete(tasks).where(eq(tasks.id, id)).run();

/** Títulos de las tareas de `ids` que pertenecen al proyecto. */
export const titlesInProject = (db: Db, projectId: number, ids: number[]) =>
  new Map(
    db
      .select({ id: tasks.id, title: tasks.title })
      .from(tasks)
      .where(and(eq(tasks.project_id, projectId), inArray(tasks.id, ids)))
      .all()
      .map((t) => [t.id, t.title]),
  );

/** ¿Se llega a `target` siguiendo las dependencias desde `from`? */
export function dependsOn(db: Db, from: number[], target: number) {
  const seen = new Set<number>();
  let frontier = from;
  while (frontier.length) {
    if (frontier.includes(target)) return true;
    for (const id of frontier) seen.add(id);
    frontier = db
      .select({ id: taskDeps.depends_on_id })
      .from(taskDeps)
      .where(inArray(taskDeps.task_id, frontier))
      .all()
      .map((r) => r.id)
      .filter((id) => !seen.has(id));
  }
  return false;
}
