// Sesión, cuenta propia y tokens para agentes.
import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import { LIMITS } from "../../../shared/domain";
import type { Db } from "../../db";
import { badRequest, forbidden, idParam, notFound, readBody, required } from "../../http";
import { hashPassword, verifyPassword } from "./crypto";
import { newAccount, newPassword } from "./input";
import { type AuthEnv, requireUser, SESSION_COOKIE } from "./middleware";
import * as repo from "./repository";

const MAX_FAILURES = 5;
const LOCK_MS = 60_000;

function startSession(db: Db, c: Context, userId: number) {
  const secure = new URL(c.req.url).protocol === "https:" || c.req.header("x-forwarded-proto") === "https";
  setCookie(c, SESSION_COOKIE, repo.createSession(db, userId), { httpOnly: true, sameSite: "Lax", secure, path: "/", maxAge: repo.SESSION_SECONDS });
}

export function authRoutes(db: Db, setupCode: string) {
  // shortcut: el bloqueo vive en memoria del proceso; con varias instancias habría que guardarlo en la base.
  const failures = new Map<string, { count: number; until: number }>();
  const signedIn = requireUser(db);
  // Para que un usuario inexistente tarde lo mismo que una contraseña incorrecta.
  const decoy = hashPassword("usuario-inexistente");

  return new Hono<AuthEnv>()
    .get("/status", (c) => {
      const token = getCookie(c, SESSION_COOKIE);
      return c.json({ setup: !repo.hasUsers(db), user: (token && repo.userBySession(db, token)) || null });
    })
    .post("/setup", async (c) => {
      const body = await readBody(c);
      if (body.code !== setupCode) throw forbidden("Código de instalación incorrecto (míralo en la consola del servidor)");
      const { password, ...account } = newAccount(body);
      const password_hash = await hashPassword(password);
      // Sin await entre la comprobación y el alta: solo puede crearse un primer usuario.
      if (repo.hasUsers(db)) throw forbidden("La instalación ya está hecha");
      const user = repo.insertUser(db, { ...account, password_hash, is_admin: true });
      startSession(db, c, user.id);
      return c.json(user, 201);
    })
    .post("/login", async (c) => {
      const body = await readBody(c);
      const username = required(body, "username", LIMITS.username, "El usuario es obligatorio");
      const password = typeof body.password === "string" ? body.password.slice(0, LIMITS.password) : "";
      const key = username.toLowerCase();
      const failed = failures.get(key);
      if (failed && failed.count >= MAX_FAILURES && failed.until > Date.now())
        throw new HTTPException(429, { message: "Demasiados intentos. Espera un minuto." });

      const user = repo.findByUsername(db, username);
      const valid = await verifyPassword(password, user?.password_hash ?? (await decoy));
      if (!user || !valid) {
        failures.set(key, { count: (failed?.count ?? 0) + 1, until: Date.now() + LOCK_MS });
        throw new HTTPException(401, { message: "Usuario o contraseña incorrectos" });
      }
      failures.delete(key);
      startSession(db, c, user.id);
      return c.json({ ok: true });
    })
    .post("/logout", (c) => {
      const token = getCookie(c, SESSION_COOKIE);
      if (token) repo.deleteSession(db, token);
      deleteCookie(c, SESSION_COOKIE, { path: "/" });
      return c.json({ ok: true });
    })
    .post("/password", signedIn, async (c) => {
      const body = await readBody(c);
      const next = newPassword(body);
      const current = typeof body.current === "string" ? body.current.slice(0, LIMITS.password) : "";
      if (!(await verifyPassword(current, repo.passwordHash(db, c.var.user.id)!))) throw badRequest("La contraseña actual no es correcta");
      repo.setPassword(db, c.var.user.id, await hashPassword(next), getCookie(c, SESSION_COOKIE));
      return c.json({ ok: true });
    })
    .get("/tokens", signedIn, (c) => c.json(repo.listTokens(db, c.var.user.id)))
    .post("/tokens", signedIn, async (c) => {
      const name = required(await readBody(c), "name", LIMITS.person, "Ponle un nombre al token");
      return c.json(repo.createApiToken(db, c.var.user.id, name), 201);
    })
    .delete("/tokens/:id", signedIn, (c) => {
      if (!repo.deleteToken(db, c.var.user.id, idParam(c))) throw notFound("Token no encontrado");
      return c.json({ ok: true });
    });
}
