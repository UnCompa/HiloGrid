// Gestión de usuarios (solo administradores).
import { Hono } from "hono";
import type { Db } from "../../db";
import { badRequest, idParam, notFound, readBody } from "../../http";
import { hashPassword } from "./crypto";
import { newAccount, newPassword } from "./input";
import { type AuthEnv, requireAdmin } from "./middleware";
import { deleteUser, findByUsername, insertUser, listUsers, setPassword } from "./repository";

export const userRoutes = (db: Db) =>
  new Hono<AuthEnv>()
    .use(requireAdmin)
    .get("/", (c) => c.json(listUsers(db)))
    .post("/", async (c) => {
      const body = await readBody(c);
      const { password, ...account } = newAccount(body);
      const password_hash = await hashPassword(password);
      if (findByUsername(db, account.username)) throw badRequest("Ese usuario ya existe");
      return c.json(insertUser(db, { ...account, password_hash, is_admin: body.is_admin === true }), 201);
    })
    .patch("/:id", async (c) => {
      const password = newPassword(await readBody(c));
      if (!setPassword(db, idParam(c), await hashPassword(password))) throw notFound("Usuario no encontrado");
      return c.json({ ok: true });
    })
    .delete("/:id", (c) => {
      const id = idParam(c);
      // Impedir borrarse a uno mismo garantiza que siempre queda un administrador.
      if (id === c.var.user.id) throw badRequest("No puedes eliminar tu propia cuenta");
      if (!deleteUser(db, id)) throw notFound("Usuario no encontrado");
      return c.json({ ok: true });
    });
