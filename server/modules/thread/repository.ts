import { and, eq } from "drizzle-orm";
import type { Tag } from "../../../shared/domain";
import type { Db } from "../../db";
import { entries } from "../../db/schema";

export const listEntries = (db: Db, taskId: number) =>
  db.select().from(entries).where(eq(entries.task_id, taskId)).orderBy(entries.created_at, entries.id).all();

export const addNote = (db: Db, task_id: number, body: string, tag: Tag | null, author: string) =>
  db.insert(entries).values({ task_id, kind: "note", tag, body, author }).returning().get();

/** Registra en el hilo un cambio hecho sobre la tarea. */
export const logChange = (db: Db, task_id: number, body: string, author: string) =>
  void db.insert(entries).values({ task_id, kind: "change", body, author }).run();

/** false si la entrada no existe o no es un bloqueo. */
export const resolveBlocker = (db: Db, id: number, resolved: boolean) =>
  db
    .update(entries)
    .set({ resolved: resolved ? 1 : 0 })
    .where(and(eq(entries.id, id), eq(entries.tag, "blocker")))
    .returning()
    .all().length > 0;
