import type { Tag, User } from "../../../shared/domain";
import { requireEntry, requireTask } from "../../access";
import type { Db } from "../../db";
import { notFound } from "../../http";
import type { Actor } from "../tasks/service";
import { addNote, listEntries, resolveBlocker } from "./repository";

export function taskThread(db: Db, user: User, taskId: number) {
  requireTask(db, user, taskId);
  return listEntries(db, taskId);
}

export function writeNote(db: Db, { user, author }: Actor, taskId: number, body: string, tag: Tag | null) {
  requireTask(db, user, taskId, "editor");
  return addNote(db, taskId, body, tag, author);
}

export function setBlockerResolved(db: Db, user: User, entryId: number, resolved: boolean) {
  requireEntry(db, user, entryId, "editor");
  if (!resolveBlocker(db, entryId, resolved)) throw notFound("Bloqueo no encontrado");
}
