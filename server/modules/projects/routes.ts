import { Hono } from "hono";
import { LIMITS, ROLE_KEYS } from "../../../shared/domain";
import { requireProject } from "../../access";
import type { Db } from "../../db";
import { badRequest, idParam, notFound, oneOf, readBody, required } from "../../http";
import type { AuthEnv } from "../auth/middleware";
import { findByUsername } from "../auth/repository";
import { createProject, deleteProject, listMembers, listProjects, removeMember, renameProject, setMember } from "./repository";

const NAME_REQUIRED = "El nombre es obligatorio";

export const projectRoutes = (db: Db) =>
  new Hono<AuthEnv>()
    .get("/", (c) => c.json(listProjects(db, c.var.user)))
    .post("/", async (c) => {
      const name = required(await readBody(c), "name", LIMITS.name, NAME_REQUIRED);
      return c.json(createProject(db, c.var.user, name), 201);
    })
    .patch("/:id", async (c) => {
      const name = required(await readBody(c), "name", LIMITS.name, NAME_REQUIRED);
      const id = idParam(c);
      requireProject(db, c.var.user, id, "owner");
      renameProject(db, id, name);
      return c.json({ ok: true });
    })
    .delete("/:id", (c) => {
      const id = idParam(c);
      requireProject(db, c.var.user, id, "owner");
      deleteProject(db, id);
      return c.json({ ok: true });
    })
    .get("/:id/members", (c) => {
      const id = idParam(c);
      requireProject(db, c.var.user, id);
      return c.json(listMembers(db, id));
    })
    .put("/:id/members", async (c) => {
      const body = await readBody(c);
      const id = idParam(c);
      requireProject(db, c.var.user, id, "owner");
      const username = required(body, "username", LIMITS.username, "El usuario es obligatorio");
      const role = oneOf(body, "role", ROLE_KEYS, "Rol inválido");
      if (!role) throw badRequest("Rol inválido");
      const user = findByUsername(db, username);
      if (!user) throw notFound("Ese usuario no existe");
      const owners = listMembers(db, id).filter((m) => m.role === "owner");
      if (role !== "owner" && owners.length === 1 && owners[0].user_id === user.id) throw badRequest("El proyecto necesita un propietario");
      setMember(db, id, user.id, role);
      return c.json(listMembers(db, id));
    })
    .delete("/:id/members/:userId", (c) => {
      const id = idParam(c);
      requireProject(db, c.var.user, id, "owner");
      const userId = Number(c.req.param("userId"));
      const owners = listMembers(db, id).filter((m) => m.role === "owner");
      if (owners.length === 1 && owners[0].user_id === userId) throw badRequest("El proyecto necesita un propietario");
      if (!removeMember(db, id, userId)) throw notFound("No es miembro del proyecto");
      return c.json(listMembers(db, id));
    });
