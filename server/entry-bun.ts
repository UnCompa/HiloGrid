// Producción en Bun: `bun run build && bun run start:bun`
import { createApp } from "./app";
import { DB_PATH, PORT } from "./config";
import { openDb } from "./db";
import { initSchema } from "./schema";
import { staticFiles } from "./static";

const db = await openDb(DB_PATH);
initSchema(db);

const app = createApp(db);
app.use("/*", staticFiles());

const server = Bun.serve({ port: PORT, fetch: app.fetch });
console.log(`HiloGrid (Bun) listo en ${server.url}`);
