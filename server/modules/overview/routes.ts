import { Hono } from "hono";
import type { Store } from "../../db";
import type { AuthEnv } from "../auth/middleware";
import { getOverview } from "./repository";

export const overviewRoutes = (store: Store) =>
  new Hono<AuthEnv>().get("/", async (c) => c.json(await store.tx((db) => getOverview(db, c.var.user))));
