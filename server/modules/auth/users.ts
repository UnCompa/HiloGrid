// Gestión de usuarios (solo administradores).
import { Hono } from "hono";
import type { Store } from "../../db";
import { badRequest, forbidden, idParam, notFound, readBody } from "../../http";
import { hashPassword } from "./crypto";
import { newAccount, newPassword } from "./input";
import { type AuthEnv, requireAdmin } from "./middleware";
import { deleteUser, findByUsername, insertUser, isAdmin, listUsers, setPassword } from "./repository";

export const userRoutes = (store: Store) =>
  new Hono<AuthEnv>()
    .use(requireAdmin)
    .get("/", async (c) => c.json(await store.tx(listUsers)))
    .post("/", async (c) => {
      const body = await readBody(c);
      const { password, ...account } = newAccount(body);
      const password_hash = await hashPassword(password);
      const user = await store.tx(async (db) => {
        if (await findByUsername(db, account.username)) throw badRequest("Ese usuario ya existe");
        return insertUser(db, { ...account, password_hash, is_admin: body.is_admin === true });
      });
      return c.json(user, 201);
    })
    .patch("/:id", async (c) => {
      const password_hash = await hashPassword(newPassword(await readBody(c)));
      const id = idParam(c);
      if (!(await store.tx((db) => setPassword(db, id, password_hash)))) throw notFound("Usuario no encontrado");
      return c.json({ ok: true });
    })
    .delete("/:id", async (c) => {
      const id = idParam(c);
      // Impedir borrarse a uno mismo garantiza que siempre queda un administrador.
      if (id === c.var.user.id) throw badRequest("No puedes eliminar tu propia cuenta");
      await store.tx(async (db) => {
        // Se revalida aquí: dos administradores borrándose a la vez no deben dejar ninguno.
        if (!(await isAdmin(db, c.var.user.id))) throw forbidden();
        if (!(await deleteUser(db, id))) throw notFound("Usuario no encontrado");
      });
      return c.json({ ok: true });
    });
