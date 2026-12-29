import { createMcpHandler } from "@modelcontextprotocol/server";
import { Hono } from "hono";
import type { Store } from "../../db";
import { userByApiToken } from "../auth/repository";
import { mcpServer } from "./server";

/** Solo acepta `Authorization: Bearer`; ignora la cookie, así otra web no puede usarlo desde tu navegador. */
export const mcpRoutes = (store: Store) =>
  new Hono().all("/", async (c) => {
    const token = c.req.header("authorization")?.match(/^Bearer (.+)$/i)?.[1];
    const user = token ? await store.tx((db) => userByApiToken(db, token)) : undefined;
    if (!user) return c.json({ error: "Token inválido" }, 401, { "WWW-Authenticate": "Bearer" });
    return createMcpHandler(() => mcpServer(store, user)).fetch(c.req.raw);
  });
