import { and, eq } from "drizzle-orm";
import type { Tag } from "../../../shared/domain";
import type { Db } from "../../db";
import { entries } from "../../db/schema";

export const listEntries = async (db: Db, taskId: number) =>
  db.select().from(entries).where(eq(entries.task_id, taskId)).orderBy(entries.created_at, entries.id);

export const addNote = async (db: Db, task_id: number, body: string, tag: Tag | null, author: string) =>
  (await db.insert(entries).values({ task_id, kind: "note", tag, body, author }).returning())[0];

/** Registra en el hilo un cambio hecho sobre la tarea. */
export const logChange = async (db: Db, task_id: number, body: string, author: string) =>
  void (await db.insert(entries).values({ task_id, kind: "change", body, author }));

/** false si la entrada no existe o no es un bloqueo. */
export const resolveBlocker = async (db: Db, id: number, resolved: boolean) =>
  (
    await db
      .update(entries)
      .set({ resolved: resolved ? 1 : 0 })
      .where(and(eq(entries.id, id), eq(entries.tag, "blocker")))
      .returning()
  ).length > 0;
