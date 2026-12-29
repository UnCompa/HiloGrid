// Producción en Bun: `bun run build && bun run start:bun`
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

const server = Bun.serve({ port: PORT, hostname: HOST, fetch: app.fetch });
console.log(`HiloGrid (Bun) listo en ${server.url}`);
