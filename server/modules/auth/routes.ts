// Sesión, cuenta propia y tokens para agentes.
import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import { DEFAULT_TOKEN_DAYS, LIMITS, TOKEN_DAYS } from "../../../shared/domain";
import type { Store } from "../../db";
import { badRequest, forbidden, idParam, notFound, readBody, required } from "../../http";
import { hashPassword, verifyPassword } from "./crypto";
import { newAccount, newPassword } from "./input";
import { type AuthEnv, requireUser, SESSION_COOKIE } from "./middleware";
import * as repo from "./repository";

const MAX_FAILURES = 5;
const LOCK_MS = 60_000;

function setSessionCookie(c: Context, token: string) {
  const secure = new URL(c.req.url).protocol === "https:" || c.req.header("x-forwarded-proto") === "https";
  setCookie(c, SESSION_COOKIE, token, { httpOnly: true, sameSite: "Lax", secure, path: "/", maxAge: repo.SESSION_SECONDS });
}

export function authRoutes(store: Store, setupCode: string) {
  // shortcut: el bloqueo vive en memoria del proceso; con varias instancias habría que guardarlo en la base.
  const failures = new Map<string, { count: number; until: number }>();
  const signedIn = requireUser(store);
  // Para que un usuario inexistente tarde lo mismo que una contraseña incorrecta.
  const decoy = hashPassword("usuario-inexistente");

  return new Hono<AuthEnv>()
    .get("/status", async (c) => {
      const token = getCookie(c, SESSION_COOKIE);
      return c.json(
        await store.tx(async (db) => ({ setup: !(await repo.hasUsers(db)), user: (token && (await repo.userBySession(db, token))) || null })),
      );
    })
    .post("/setup", async (c) => {
      const body = await readBody(c);
      if (body.code !== setupCode) throw forbidden("Código de instalación incorrecto (míralo en la consola del servidor)");
      const { password, ...account } = newAccount(body);
      const password_hash = await hashPassword(password);
      // Comprobación y alta en la misma transacción: solo puede crearse un primer usuario.
      const { user, token } = await store.tx(async (db) => {
        if (await repo.hasUsers(db)) throw forbidden("La instalación ya está hecha");
        const user = await repo.insertUser(db, { ...account, password_hash, is_admin: true });
        return { user, token: await repo.createSession(db, user.id) };
      });
      setSessionCookie(c, token);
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

      const user = await store.tx((db) => repo.findByUsername(db, username));
      const valid = await verifyPassword(password, user?.password_hash ?? (await decoy));
      if (!user || !valid) {
        failures.set(key, { count: (failed?.count ?? 0) + 1, until: Date.now() + LOCK_MS });
        throw new HTTPException(401, { message: "Usuario o contraseña incorrectos" });
      }
      failures.delete(key);
      const session = await store.tx(async (db) => {
        // Si la contraseña cambió mientras se verificaba, la antigua ya no abre sesión.
        if ((await repo.passwordHash(db, user.id)) !== user.password_hash) throw new HTTPException(401, { message: "Usuario o contraseña incorrectos" });
        return repo.createSession(db, user.id);
      });
      setSessionCookie(c, session);
      return c.json({ ok: true });
    })
    .post("/logout", async (c) => {
      const token = getCookie(c, SESSION_COOKIE);
      if (token) await store.tx((db) => repo.deleteSession(db, token));
      deleteCookie(c, SESSION_COOKIE, { path: "/" });
      return c.json({ ok: true });
    })
    .post("/password", signedIn, async (c) => {
      const body = await readBody(c);
      const next = newPassword(body);
      const current = typeof body.current === "string" ? body.current.slice(0, LIMITS.password) : "";
      if (!(await verifyPassword(current, (await store.tx((db) => repo.passwordHash(db, c.var.user.id)))!))) throw badRequest("La contraseña actual no es correcta");
      const password_hash = await hashPassword(next);
      await store.tx((db) => repo.setPassword(db, c.var.user.id, password_hash, getCookie(c, SESSION_COOKIE)));
      return c.json({ ok: true });
    })
    .get("/tokens", signedIn, async (c) => c.json(await store.tx((db) => repo.listTokens(db, c.var.user.id))))
    .post("/tokens", signedIn, async (c) => {
      const body = await readBody(c);
      const name = required(body, "name", LIMITS.person, "Ponle un nombre al token");
      const days = body.days ?? DEFAULT_TOKEN_DAYS;
      if (!TOKEN_DAYS.some((d) => d === days)) throw badRequest(`Caducidad: elige ${TOKEN_DAYS.join(", ")} días`);
      return c.json(await store.tx((db) => repo.createApiToken(db, c.var.user.id, name, days as number)), 201);
    })
    .delete("/tokens/:id", signedIn, async (c) => {
      const id = idParam(c);
      if (!(await store.tx((db) => repo.deleteToken(db, c.var.user.id, id)))) throw notFound("Token no encontrado");
      return c.json({ ok: true });
    });
}
