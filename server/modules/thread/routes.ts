import { Hono } from "hono";
import { LIMITS, TAG_KEYS } from "../../../shared/domain";
import type { Db } from "../../db";
import { badRequest, idParam, oneOf, readBody, required } from "../../http";
import type { AuthEnv } from "../auth/middleware";
import { setBlockerResolved, taskThread, writeNote } from "./service";

export const threadRoutes = (db: Db) =>
  new Hono<AuthEnv>()
    .get("/tasks/:id/thread", (c) => c.json(taskThread(db, c.var.user, idParam(c))))
    .post("/tasks/:id/thread", async (c) => {
      const body = await readBody(c);
      const note = required(body, "body", LIMITS.body, "La nota no puede estar vacía");
      const tag = body.tag === null ? null : (oneOf(body, "tag", TAG_KEYS, "Tag inválido") ?? null);
      return c.json(writeNote(db, { user: c.var.user, author: c.var.user.name }, idParam(c), note, tag), 201);
    })
    .patch("/entries/:id", async (c) => {
      const { resolved } = await readBody(c);
      if (typeof resolved !== "boolean") throw badRequest("resolved debe ser true o false");
      setBlockerResolved(db, c.var.user, idParam(c), resolved);
      return c.json({ ok: true });
    });
