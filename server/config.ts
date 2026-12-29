export const PORT = Number(process.env.PORT ?? 3000);
/** Interfaz en la que escucha. Por defecto todas; usa 127.0.0.1 detrás de un proxy inverso. */
export const HOST: string | undefined = process.env.HOST || undefined;
export const DB_PATH = process.env.DB_PATH ?? "tablero.db";

const databaseUrl = process.env.DATABASE_URL || undefined;
// Falla en vez de caer en SQLite: los datos acabarían donde nadie los espera.
if (databaseUrl && !/^postgres(ql)?:\/\//.test(databaseUrl)) throw new Error("DATABASE_URL solo admite postgres://; para SQLite usa DB_PATH");
/** Si está definida se usa PostgreSQL en lugar de SQLite. */
export const PG_URL = databaseUrl;
