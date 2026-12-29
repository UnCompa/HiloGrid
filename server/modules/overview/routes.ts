import { Hono } from "hono";
import type { Store } from "../../db";
import type { AuthEnv } from "../auth/middleware";
import { getOverview, listTaskRefs } from "./repository";

export const overviewRoutes = (store: Store) =>
  new Hono<AuthEnv>()
    .get("/", async (c) => c.json(await store.tx((db) => getOverview(db, c.var.user))))
    .get("/tasks", async (c) => c.json(await store.tx((db) => listTaskRefs(db, c.var.user))));
