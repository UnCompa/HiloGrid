import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { User } from "../../../shared/domain";
import type { Store } from "../../db";
import { forbidden } from "../../http";
import { userBySession } from "./repository";

export const SESSION_COOKIE = "hg_session";
export type AuthEnv = { Variables: { user: User } };

export const requireUser = (store: Store) =>
  createMiddleware<AuthEnv>(async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE);
    const user = token ? await store.tx((db) => userBySession(db, token)) : undefined;
    if (!user) throw new HTTPException(401, { message: "Inicia sesión" });
    c.set("user", user);
    await next();
  });

export const requireAdmin = createMiddleware<AuthEnv>(async (c, next) => {
  if (!c.var.user.is_admin) throw forbidden();
  await next();
});
