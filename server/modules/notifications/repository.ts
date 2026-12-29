import { and, desc, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { MAX_NOTIFICATIONS, type Notification, type User } from "../../../shared/domain";
import type { Db } from "../../db";
import { entries, notifications, projects, tasks } from "../../db/schema";
import { listProjects } from "../projects/repository";

type New = Pick<typeof notifications.$inferInsert, "task_id" | "entry_id" | "kind" | "actor">;

/** Un aviso para cada usuario; quien llama ya excluyó al autor. */
export async function notify(db: Db, userIds: number[], values: New) {
  for (const user_id of userIds) {
    // Reasignar de ida y vuelta no acumula avisos sin leer.
    if (values.kind === "assigned")
      await db
        .delete(notifications)
        .where(and(eq(notifications.user_id, user_id), eq(notifications.task_id, values.task_id), eq(notifications.kind, "assigned"), isNull(notifications.read_at)));
    await db.insert(notifications).values({ ...values, user_id });
    const newest = db
      .select({ id: notifications.id })
      .from(notifications)
      .where(eq(notifications.user_id, user_id))
      .orderBy(desc(notifications.id))
      .limit(MAX_NOTIFICATIONS);
    await db.delete(notifications).where(and(eq(notifications.user_id, user_id), notInArray(notifications.id, newest)));
  }
}

/** Los avisos del usuario que puede ver ahora: sin proyectos ajenos ni nada de la papelera. */
export async function listNotifications(db: Db, user: User): Promise<Notification[]> {
  const visible = (await listProjects(db, user)).map((p) => p.id);
  const rows = await db
    .select({
      id: notifications.id,
      kind: notifications.kind,
      actor: notifications.actor,
      task_id: notifications.task_id,
      task_title: tasks.title,
      project_id: tasks.project_id,
      project_name: projects.name,
      excerpt: entries.body,
      read_at: notifications.read_at,
      created_at: notifications.created_at,
    })
    .from(notifications)
    .innerJoin(tasks, eq(tasks.id, notifications.task_id))
    .innerJoin(projects, eq(projects.id, tasks.project_id))
    .leftJoin(entries, eq(entries.id, notifications.entry_id))
    .where(and(eq(notifications.user_id, user.id), inArray(tasks.project_id, visible), isNull(tasks.deleted_at)))
    .orderBy(desc(notifications.id));
  return rows.map((n) => ({ ...n, excerpt: n.excerpt?.slice(0, 200) ?? null }));
}

/** false si no hay entre `ids` ninguno de este usuario. */
export const markRead = async (db: Db, userId: number, ids: number[]) =>
  (
    await db
      .update(notifications)
      .set({ read_at: new Date().toISOString() })
      .where(and(eq(notifications.user_id, userId), inArray(notifications.id, ids)))
      .returning()
  ).length > 0;
