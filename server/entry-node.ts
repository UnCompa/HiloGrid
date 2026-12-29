// Producción en Node: `npm run build && npm run start:node`
import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { DB_PATH, HOST, PORT } from "./config";
import { openDb } from "./db";
import { initSchema } from "./db/migrate";
import { setupCode } from "./setup";
import { onShutdown } from "./shutdown";
import { staticFiles } from "./static";

const store = await openDb(DB_PATH);
await initSchema(store);
onShutdown(store.close);

const app = createApp(store, { setupCode: await setupCode(store) });
app.use("/*", staticFiles());

serve({ fetch: app.fetch, port: PORT, hostname: HOST }, (info) => console.log(`HiloGrid (Node) listo en http://localhost:${info.port}`));
