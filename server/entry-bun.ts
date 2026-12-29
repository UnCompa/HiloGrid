// Producción en Bun: `bun run build && bun run start:bun`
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

const server = Bun.serve({ port: PORT, hostname: HOST, fetch: app.fetch });
console.log(`HiloGrid (Bun) listo en ${server.url}`);
