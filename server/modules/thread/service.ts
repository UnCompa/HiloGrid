import type { Tag, User } from "../../../shared/domain";
import { splitMentions } from "../../../shared/mentions";
import { requireEntry, requireTask } from "../../access";
import type { Db } from "../../db";
import { notFound } from "../../http";
import { notify } from "../notifications/repository";
import { listAssignees } from "../projects/repository";
import type { Actor } from "../tasks/service";
import { addNote, listEntries, resolveBlocker } from "./repository";

export async function taskThread(db: Db, user: User, taskId: number) {
  await requireTask(db, user, taskId);
  return listEntries(db, taskId);
}

export async function writeNote(db: Db, { user, author }: Actor, taskId: number, body: string, tag: Tag | null) {
  const projectId = await requireTask(db, user, taskId, "editor");
  const entry = await addNote(db, taskId, body, tag, author);
  const people = await listAssignees(db, projectId);
  const mentioned = new Set(splitMentions(body, people.map((p) => p.username)).map((part) => part.user));
  const ids = people.filter((p) => p.user_id !== user.id && mentioned.has(p.username.toLowerCase())).map((p) => p.user_id);
  await notify(db, ids, { task_id: taskId, entry_id: entry.id, kind: "mention", actor: author });
  return entry;
}

export async function setBlockerResolved(db: Db, user: User, entryId: number, resolved: boolean) {
  await requireEntry(db, user, entryId, "editor");
  if (!(await resolveBlocker(db, entryId, resolved))) throw notFound("blockerNotFound");
}
