import { Hono } from "hono";
import { LIMITS, ROLE_KEYS } from "../../../shared/domain";
import { requireProject } from "../../access";
import type { Store } from "../../db";
import { badRequest, idParam, notFound, oneOf, readBody, required } from "../../http";
import type { AuthEnv } from "../auth/middleware";
import { findByUsername } from "../auth/repository";
import { createProject, listAssignees, listMembers, listProjects, removeMember, renameProject, setMember, trashProject } from "./repository";

const NAME_REQUIRED = "nameRequired";

export const projectRoutes = (store: Store) =>
  new Hono<AuthEnv>()
    .get("/", async (c) => c.json(await store.tx((db) => listProjects(db, c.var.user))))
    .post("/", async (c) => {
      const name = required(await readBody(c), "name", LIMITS.name, NAME_REQUIRED);
      return c.json(await store.tx((db) => createProject(db, c.var.user, name)), 201);
    })
    .patch("/:id", async (c) => {
      const name = required(await readBody(c), "name", LIMITS.name, NAME_REQUIRED);
      const id = idParam(c);
      await store.tx(async (db) => {
        await requireProject(db, c.var.user, id, "owner");
        await renameProject(db, id, name);
      });
      return c.json({ ok: true });
    })
    .delete("/:id", async (c) => {
      const id = idParam(c);
      await store.tx(async (db) => {
        await requireProject(db, c.var.user, id, "owner");
        await trashProject(db, id);
      });
      return c.json({ ok: true });
    })
    .get("/:id/members", async (c) => {
      const id = idParam(c);
      return c.json(
        await store.tx(async (db) => {
          await requireProject(db, c.var.user, id);
          return listMembers(db, id);
        }),
      );
    })
    .get("/:id/assignees", async (c) => {
      const id = idParam(c);
      return c.json(
        await store.tx(async (db) => {
          await requireProject(db, c.var.user, id);
          return listAssignees(db, id);
        }),
      );
    })
    .put("/:id/members", async (c) => {
      const body = await readBody(c);
      const id = idParam(c);
      const members = await store.tx(async (db) => {
        await requireProject(db, c.var.user, id, "owner");
        const username = required(body, "username", LIMITS.username, "usernameRequired");
        const role = oneOf(body, "role", ROLE_KEYS, "invalidRole");
        if (!role) throw badRequest("invalidRole");
        const user = await findByUsername(db, username);
        if (!user) throw notFound("noSuchUser");
        const owners = (await listMembers(db, id)).filter((m) => m.role === "owner");
        if (role !== "owner" && owners.length === 1 && owners[0].user_id === user.id) throw badRequest("ownerRequired");
        await setMember(db, id, user.id, role);
        return listMembers(db, id);
      });
      return c.json(members);
    })
    .delete("/:id/members/:userId", async (c) => {
      const id = idParam(c);
      const members = await store.tx(async (db) => {
        await requireProject(db, c.var.user, id, "owner");
        const userId = idParam(c, "userId");
        const owners = (await listMembers(db, id)).filter((m) => m.role === "owner");
        if (owners.length === 1 && owners[0].user_id === userId) throw badRequest("ownerRequired");
        if (!(await removeMember(db, id, userId))) throw notFound("notMember");
        return listMembers(db, id);
      });
      return c.json(members);
    });
