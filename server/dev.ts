// Desarrollo (Bun o Node): un solo proceso con la API de Hono y Vite como middleware (HMR).
import { getRequestListener } from "@hono/node-server";
import { createServer as createHttpServer } from "node:http";
import { createServer as createVite } from "vite";
import { createApp } from "./app";
import { DB_PATH, PORT } from "./config";
import { openDb } from "./db";
import { initSchema } from "./db/migrate";
import { setupCode } from "./setup";
import { onShutdown } from "./shutdown";

const store = await openDb(DB_PATH);
await initSchema(store);
onShutdown(store.close);

const api = getRequestListener(createApp(store, { setupCode: await setupCode(store) }).fetch);
const http = createHttpServer((req, res) => {
  if (req.url?.startsWith("/api/") || req.url?.split("?")[0] === "/mcp") return api(req, res);
  vite.middlewares(req, res);
});
const vite = await createVite({ server: { middlewareMode: true, hmr: { server: http } }, appType: "spa" });

http.listen(PORT, () => console.log(`HiloGrid (${typeof (globalThis as any).Bun !== "undefined" ? "Bun" : "Node"}, dev) listo en http://localhost:${PORT}`));
