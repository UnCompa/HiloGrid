import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { Db } from "./db";
import { limitBody, requireJson } from "./http";
import { type AuthEnv, requireUser } from "./modules/auth/middleware";
import { authRoutes } from "./modules/auth/routes";
import { userRoutes } from "./modules/auth/users";
import { publish } from "./modules/events/bus";
import { eventRoutes } from "./modules/events/routes";
import { mcpRoutes } from "./modules/mcp/routes";
import { projectRoutes } from "./modules/projects/routes";
import { taskRoutes } from "./modules/tasks/routes";
import { threadRoutes } from "./modules/thread/routes";

/** Avisa a las pestañas abiertas tras cada escritura que salió bien. */
const announceWrites = createMiddleware(async (c, next) => {
  await next();
  if (c.req.method !== "GET" && c.res.ok) publish();
});

/** API REST y MCP de HiloGrid. Solo usa APIs web estándar: corre igual en Bun y en Node. */
export function createApp(db: Db, { setupCode }: { setupCode: string }) {
  const api = new Hono<AuthEnv>();
  api.route("/auth", authRoutes(db, setupCode)); // gestiona su propia sesión
  api.use("*", requireUser(db), announceWrites);
  api.route("/events", eventRoutes(db));
  api.route("/users", userRoutes(db));
  api.route("/projects", projectRoutes(db));
  api.route("/", taskRoutes(db));
  api.route("/", threadRoutes(db));

  const app = new Hono();
  app.use("/api/*", requireJson, limitBody);
  app.route("/api", api);
  app.use("/mcp", limitBody);
  app.route("/mcp", mcpRoutes(db));

  app.onError((error, c) => {
    if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
    console.error(error);
    return c.json({ error: "Error interno" }, 500);
  });
  app.notFound((c) => (c.req.path.startsWith("/api/") ? c.json({ error: "No encontrado" }, 404) : c.text("No encontrado", 404)));
  return app;
}
