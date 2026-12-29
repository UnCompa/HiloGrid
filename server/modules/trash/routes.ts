// Papelera: restaurar o eliminar para siempre. Solo actúa sobre lo que ya está en ella.
import { Hono } from "hono";
import type { User } from "../../../shared/domain";
import { requireProject, requireTask } from "../../access";
import type { Db, Store } from "../../db";
import { idParam } from "../../http";
import type { AuthEnv } from "../auth/middleware";
import { listTrash, purgeProject, purgeTask, restoreProject, restoreTask } from "./repository";

export function trashRoutes(store: Store) {
  const project = (db: Db, user: User, id: number) => requireProject(db, user, id, "owner", true);
  const task = (db: Db, user: User, id: number) => requireTask(db, user, id, "editor", true);
  const act = (check: (db: Db, user: User, id: number) => Promise<unknown>, action: (db: Db, id: number) => Promise<void>, user: User, id: number) =>
    store.tx(async (db) => {
      await check(db, user, id);
      await action(db, id);
    });

  return new Hono<AuthEnv>()
    .get("/", async (c) => c.json(await store.tx((db) => listTrash(db, c.var.user))))
    .post("/projects/:id/restore", async (c) => {
      await act(project, restoreProject, c.var.user, idParam(c));
      return c.json({ ok: true });
    })
    .delete("/projects/:id", async (c) => {
      await act(project, purgeProject, c.var.user, idParam(c));
      return c.json({ ok: true });
    })
    .post("/tasks/:id/restore", async (c) => {
      await act(task, restoreTask, c.var.user, idParam(c));
      return c.json({ ok: true });
    })
    .delete("/tasks/:id", async (c) => {
      await act(task, purgeTask, c.var.user, idParam(c));
      return c.json({ ok: true });
    });
}
