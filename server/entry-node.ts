// Producción en Node: `npm run build && npm run start:node`
import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { DB_PATH, HOST, PORT } from "./config";
import { openDb } from "./db";
import { initSchema } from "./db/migrate";
import { setupCode } from "./setup";
import { onShutdown } from "./shutdown";
import { staticFiles } from "./static";

const { db, close } = await openDb(DB_PATH);
initSchema(db);
onShutdown(close);

const app = createApp(db, { setupCode: setupCode(db) });
app.use("/*", staticFiles());

serve({ fetch: app.fetch, port: PORT, hostname: HOST }, (info) => console.log(`HiloGrid (Node) listo en http://localhost:${info.port}`));
