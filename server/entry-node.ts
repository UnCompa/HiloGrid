// Producción en Node: `npm run build && npm run start:node`
import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { DB_PATH, PORT } from "./config";
import { openDb } from "./db";
import { initSchema } from "./schema";
import { staticFiles } from "./static";

const db = await openDb(DB_PATH);
initSchema(db);

const app = createApp(db);
app.use("/*", staticFiles());

serve({ fetch: app.fetch, port: PORT }, (info) => console.log(`HiloGrid (Node) listo en http://localhost:${info.port}`));
