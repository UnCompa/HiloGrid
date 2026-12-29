import type { Tag, User } from "../../../shared/domain";
import { requireEntry, requireTask } from "../../access";
import type { Db } from "../../db";
import { notFound } from "../../http";
import type { Actor } from "../tasks/service";
import { addNote, listEntries, resolveBlocker } from "./repository";

export async function taskThread(db: Db, user: User, taskId: number) {
  await requireTask(db, user, taskId);
  return listEntries(db, taskId);
}

export async function writeNote(db: Db, { user, author }: Actor, taskId: number, body: string, tag: Tag | null) {
  await requireTask(db, user, taskId, "editor");
  return addNote(db, taskId, body, tag, author);
}

export async function setBlockerResolved(db: Db, user: User, entryId: number, resolved: boolean) {
  await requireEntry(db, user, entryId, "editor");
  if (!(await resolveBlocker(db, entryId, resolved))) throw notFound("Bloqueo no encontrado");
}
