import { createMcpHandler } from "@modelcontextprotocol/server";
import { Hono } from "hono";
import type { Db } from "../../db";
import { userByApiToken } from "../auth/repository";
import { mcpServer } from "./server";

/** Solo acepta `Authorization: Bearer`; ignora la cookie, así otra web no puede usarlo desde tu navegador. */
export const mcpRoutes = (db: Db) =>
  new Hono().all("/", (c) => {
    const token = c.req.header("authorization")?.match(/^Bearer (.+)$/i)?.[1];
    const user = token ? userByApiToken(db, token) : undefined;
    if (!user) return c.json({ error: "Token inválido" }, 401, { "WWW-Authenticate": "Bearer" });
    return createMcpHandler(() => mcpServer(db, user)).fetch(c.req.raw);
  });
