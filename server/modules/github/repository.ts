import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Db } from "../../db";
import { projects, tasks, webhookRefs, webhooks } from "../../db/schema";

export const webhookOf = async (db: Db, projectId: number) =>
  (await db.select().from(webhooks).where(eq(webhooks.project_id, projectId)))[0];

/** El secreto que puede escribir ahora: nada si no hay webhook o el proyecto está en la papelera. */
export const activeSecret = async (db: Db, projectId: number) =>
  (
    await db
      .select({ secret: webhooks.secret })
      .from(webhooks)
      .innerJoin(projects, eq(projects.id, webhooks.project_id))
      .where(and(eq(webhooks.project_id, projectId), isNull(projects.deleted_at)))
  )[0]?.secret;

export async function saveSecret(db: Db, project_id: number, secret: string) {
  const values = { secret, created_at: new Date().toISOString() };
  await db
    .insert(webhooks)
    .values({ project_id, ...values })
    .onConflictDoUpdate({ target: webhooks.project_id, set: values });
}

export const deleteWebhook = async (db: Db, projectId: number) => void (await db.delete(webhooks).where(eq(webhooks.project_id, projectId)));

/** De `ids`, las tareas de este proyecto que no están en la papelera. */
export const writableTasks = async (db: Db, projectId: number, ids: number[]) =>
  new Set(
    (await db.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.project_id, projectId), inArray(tasks.id, ids), isNull(tasks.deleted_at)))).map((t) => t.id),
  );

/** false si esa referencia ya se anotó en la tarea (reentrega o el mismo commit en otra rama). */
export const claimRef = async (db: Db, task_id: number, ref: string) =>
  (await db.insert(webhookRefs).values({ task_id, ref }).onConflictDoNothing().returning()).length > 0;
