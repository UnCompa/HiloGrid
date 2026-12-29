import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { errorBody } from "../shared/errors";
import type { Store } from "./db";
import { limitBody, requireJson } from "./http";
import { type AuthEnv, requireUser } from "./modules/auth/middleware";
import { authRoutes } from "./modules/auth/routes";
import { userRoutes } from "./modules/auth/users";
import { publish } from "./modules/events/bus";
import { eventRoutes } from "./modules/events/routes";
import { githubHookRoutes, webhookSettingsRoutes } from "./modules/github/routes";
import { mcpRoutes } from "./modules/mcp/routes";
import { notificationRoutes } from "./modules/notifications/routes";
import { overviewRoutes } from "./modules/overview/routes";
import { projectRoutes } from "./modules/projects/routes";
import { taskRoutes } from "./modules/tasks/routes";
import { threadRoutes } from "./modules/thread/routes";
import { trashRoutes } from "./modules/trash/routes";

/** Avisa a las pestañas abiertas tras cada escritura que salió bien. */
const announceWrites = createMiddleware(async (c, next) => {
  await next();
  if (c.req.method !== "GET" && c.res.ok) publish();
});

/** API REST y MCP de HiloGrid. Solo usa APIs web estándar: corre igual en Bun y en Node. */
export function createApp(store: Store, { setupCode }: { setupCode: string }) {
  const api = new Hono<AuthEnv>();
  api.route("/auth", authRoutes(store, setupCode)); // gestiona su propia sesión
  api.use("*", requireUser(store), announceWrites);
  api.route("/events", eventRoutes(store));
  api.route("/users", userRoutes(store));
  api.route("/projects", projectRoutes(store));
  api.route("/projects", webhookSettingsRoutes(store));
  api.route("/notifications", notificationRoutes(store));
  api.route("/overview", overviewRoutes(store));
  api.route("/", taskRoutes(store));
  api.route("/", threadRoutes(store));
  api.route("/trash", trashRoutes(store));

  const app = new Hono();
  app.use("/api/*", requireJson);
  // Antes del límite general y de la sesión: el webhook trae su propio tope y se autentica con la firma.
  app.route("/api/webhooks", githubHookRoutes(store));
  app.use("/api/*", limitBody);
  app.route("/api", api);
  app.use("/mcp", limitBody);
  app.route("/mcp", mcpRoutes(store));

  app.onError((error, c) => {
    if (error instanceof HTTPException) return c.json((error.cause as ReturnType<typeof errorBody> | undefined) ?? { error: error.message }, error.status);
    console.error(error);
    return c.json(errorBody("internal"), 500);
  });
  app.notFound((c) => (c.req.path.startsWith("/api/") ? c.json(errorBody("notFound"), 404) : c.text("No encontrado", 404)));
  return app;
}
