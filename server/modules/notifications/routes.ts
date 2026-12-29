import { Hono } from "hono";
import type { Store } from "../../db";
import { idParam, notFound } from "../../http";
import type { AuthEnv } from "../auth/middleware";
import { listNotifications, markRead } from "./repository";

export const notificationRoutes = (store: Store) =>
  new Hono<AuthEnv>()
    .get("/", async (c) => c.json(await store.tx((db) => listNotifications(db, c.var.user))))
    .post("/read", async (c) => {
      await store.tx(async (db) => {
        const unread = (await listNotifications(db, c.var.user)).filter((n) => !n.read_at).map((n) => n.id);
        await markRead(db, c.var.user.id, unread);
      });
      return c.json({ ok: true });
    })
    .post("/:id/read", async (c) => {
      const id = idParam(c);
      if (!(await store.tx((db) => markRead(db, c.var.user.id, [id])))) throw notFound();
      return c.json({ ok: true });
    });
