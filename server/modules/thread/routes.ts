import { Hono } from "hono";
import { LIMITS, TAG_KEYS } from "../../../shared/domain";
import type { Store } from "../../db";
import { badRequest, idParam, oneOf, readBody, required } from "../../http";
import type { AuthEnv } from "../auth/middleware";
import { setBlockerResolved, taskThread, writeNote } from "./service";

export const threadRoutes = (store: Store) =>
  new Hono<AuthEnv>()
    .get("/tasks/:id/thread", async (c) => {
      const id = idParam(c);
      return c.json(await store.tx((db) => taskThread(db, c.var.user, id)));
    })
    .post("/tasks/:id/thread", async (c) => {
      const body = await readBody(c);
      const note = required(body, "body", LIMITS.body, "La nota no puede estar vacía");
      const tag = body.tag === null ? null : (oneOf(body, "tag", TAG_KEYS, "Tag inválido") ?? null);
      const id = idParam(c);
      return c.json(await store.tx((db) => writeNote(db, { user: c.var.user, author: c.var.user.name }, id, note, tag)), 201);
    })
    .patch("/entries/:id", async (c) => {
      const { resolved } = await readBody(c);
      if (typeof resolved !== "boolean") throw badRequest("resolved debe ser true o false");
      const id = idParam(c);
      await store.tx((db) => setBlockerResolved(db, c.var.user, id, resolved));
      return c.json({ ok: true });
    });
