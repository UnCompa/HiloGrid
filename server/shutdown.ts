/** Cierra la base al recibir Ctrl+C o `docker stop`, para que SQLite vuelque el WAL (o se cierren las conexiones). */
export function onShutdown(close: () => void | Promise<void>) {
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => {
      Promise.resolve(close()).finally(() => process.exit(0));
    });
}
