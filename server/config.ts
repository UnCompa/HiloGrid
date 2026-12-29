export const PORT = Number(process.env.PORT ?? 3000);
/** Interfaz en la que escucha. Por defecto todas; usa 127.0.0.1 detrás de un proxy inverso. */
export const HOST: string | undefined = process.env.HOST || undefined;
export const DB_PATH = process.env.DB_PATH ?? "tablero.db";
